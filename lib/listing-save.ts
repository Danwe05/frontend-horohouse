// Saves a listing: the listing, its photos, then its rooms. Every part already sent is remembered,
// so trying again after a cut finishes what is missing instead of making a second listing.
import apiClient from '@/lib/api';
import { hallToDto, type HallForm } from '@/lib/hall-form';
import { formToDto, roomToDto, studentDto, type ListingForm, type Photo, type RoomDraft } from '@/lib/listing-form';

const pics = (p: any): any[] => (p?.property ?? p?.data ?? p)?.images ?? [];
const idOf = (r: any) => String(r?._id ?? r?.id ?? r?.property?._id ?? r?.property?.id ?? r?.room?._id ?? r?.data?._id ?? '');

/** Sends the new photos a few at a time; each one gets its publicId as soon as it's up */
async function sendPhotos(photos: Photo[], known: string[], send: (files: File[]) => Promise<any>, step: (done: number, total: number) => void, report: (p: Photo[]) => void): Promise<Photo[]> {
  let all = photos; const seen = new Set(known);
  const wait = photos.filter((p) => p.file && !p.publicId);
  for (let i = 0; i < wait.length; i += 5) {
    step(i, wait.length);
    const part = wait.slice(i, i + 5);
    const fresh = (await send(part.map((p) => p.file!))).map((x: any) => x?.publicId).filter((x: string) => x && !seen.has(x));
    fresh.forEach((x: string) => seen.add(x));
    // Not all accepted: we can't tell which, so their order is left alone (publicId 'sent')
    const ids = part.map((_, k) => (fresh.length === part.length ? fresh[k] : 'sent'));
    all = all.map((p) => { const k = part.findIndex((x) => x.id === p.id); return k < 0 ? p : { ...p, publicId: ids[k], file: undefined }; });
    report(all);
  }
  return all;
}

export async function saveRoom(listingId: string, room: RoomDraft, before: Photo[], report: (r: RoomDraft) => void = () => undefined): Promise<RoomDraft> {
  let r = room;
  if (r.id) await apiClient.updateRoom(r.id, roomToDto(r));
  else {
    const id = idOf(await apiClient.createRoom({ propertyId: listingId, ...roomToDto(r) } as any));
    if (!id) throw new Error('room');
    r = { ...r, id }; report(r);
  }
  for (const p of before) if (p.publicId && !r.photos.some((x) => x.publicId === p.publicId)) await apiClient.deleteRoomImage(r.id!, p.publicId);
  const photos = await sendPhotos(r.photos, before.map((p) => p.publicId ?? ''), async (files) => {
    const fd = new FormData(); files.forEach((f) => fd.append('images', f));
    const x: any = await apiClient.uploadRoomImages(r.id!, fd);
    return (x?.room ?? x?.data ?? x)?.images ?? [];
  }, () => undefined, (l) => { r = { ...r, photos: l }; report(r); });
  return { ...r, photos };
}

interface Sending<F> {
  id?: string; /** Editing: the photos it had */ before: Photo[]; /** Not the first try */ again?: boolean; forHost?: string; /** Keeps what has been sent, for a retry */ report: (f: F, id: string) => void;
  step: (what: 'listing' | 'photos' | 'rooms', done?: number, total?: number) => void;
}
/** The listing itself, then its photos in their order */
async function savePart<F extends { photos: Photo[] }>(form: F, dto: (creating: boolean) => Record<string, any>, o: Sending<F>): Promise<{ f: F; id: string; approved: boolean }> {
  let f = form; let id = o.id ?? ''; let approved = false;
  o.step('listing');
  if (id) {
    const r: any = await apiClient.updateProperty(id, dto(false));
    approved = String((r?.property ?? r)?.approvalStatus ?? '') === 'approved';
  } else {
    const r: any = await apiClient.createProperty({ ...dto(true), ...(o.forHost && { onBehalfOf: o.forHost }) });
    id = idOf(r);
    if (!id) throw new Error('listing');
    approved = String((r?.property ?? r)?.approvalStatus ?? '') === 'approved';
    o.report(f, id);
  }

  const gone = o.before.filter((p) => p.publicId && !f.photos.some((x) => x.publicId === p.publicId));
  for (const p of gone) await apiClient.deletePropertyImage(id, p.publicId!);
  if (gone.length) o.report(f, id);
  const photos = await sendPhotos(f.photos, o.before.map((p) => p.publicId ?? ''), async (files) => pics(await apiClient.uploadPropertyImages(id, files)),
    (a, b) => o.step('photos', a, b), (l) => { f = { ...f, photos: l }; o.report(f, id); });
  f = { ...f, photos };
  // The first photo is the cover
  const want = photos.map((p) => p.publicId ?? ''); const had = o.before.filter((p) => !gone.includes(p)).map((p) => p.publicId ?? '');
  // New photos land after the old ones; on a second try we can't be sure, so the order is always sent
  const landed = [...had, ...want.filter((x) => !had.includes(x))];
  if (want.length > 1 && want.every((x) => x && x !== 'sent') && (o.again || landed.join() !== want.join())) await apiClient.updateProperty(id, { images: want.map((publicId) => ({ publicId })) });
  return { f, id, approved };
}
/** Set up for a host: they get a notification and an email to check and publish it */
const tellHost = (id: string) => apiClient.request({ method: 'POST', url: `/admin/hosts/listings/${id}/send`, data: {} }).catch(() => undefined);

export async function saveHall(form: HallForm, o: Sending<HallForm>): Promise<{ id: string; approved: boolean }> {
  const { id, approved } = await savePart(form, () => hallToDto(form), o);
  if (o.forHost) await tellHost(id);
  return { id, approved };
}

export interface Saved { id: string; approved: boolean; studentFailed: boolean }
export async function saveListing(form: ListingForm, o: Sending<ListingForm> & { wasStudent: boolean }): Promise<Saved> {
  const part = await savePart(form, (creating) => formToDto(form, creating), o);
  const { id, approved } = part; let f = part.f;

  for (let i = 0; i < f.rooms.length; i++) {
    o.step('rooms', i, f.rooms.length);
    const put = (r: RoomDraft) => { f = { ...f, rooms: f.rooms.map((x) => (x.key === r.key ? r : x)) }; o.report(f, id); };
    put(await saveRoom(id, f.rooms[i], [], put));
  }

  // The home is saved either way
  let studentFailed = false;
  if (f.listingType === 'rent') {
    try {
      if (f.student.enabled) await apiClient.enrollPropertyInStudentProgramme(id, studentDto(f.student));
      else if (o.wasStudent) await apiClient.removeStudentPropertyEnrollment(id);
    } catch { studentFailed = true; }
  }
  if (o.forHost) await tellHost(id);
  return { id, approved, studentFailed };
}
