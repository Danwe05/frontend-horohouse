'use client';

// What a stay page needs beyond the listing itself: the room types and the nights already taken.
import { useEffect, useMemo, useState } from 'react';
import apiClient from '@/lib/api';
import type { Room } from '@/types/room';
import { addDays, blockedNights, isHotel, mayHaveRooms, nightsOf, todayKey } from '@/lib/stay-booking';

export type StayRoom = Room & { breakfastPrice?: number };

export function useStay(property: any, roomId?: string) {
  const id = String(property?._id ?? '');
  const wantsRooms = !!id && mayHaveRooms(property);
  const [rooms, setRooms] = useState<StayRoom[]>([]);
  const [roomsReady, setRoomsReady] = useState(!wantsRooms);
  const [taken, setTaken] = useState<Record<string, string[]>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!wantsRooms) { setRoomsReady(true); return; }
    let on = true;
    setRoomsReady(false);
    apiClient.getRoomsByProperty(id)
      .then((r: any) => { if (on) setRooms((Array.isArray(r) ? r : r?.rooms ?? []).filter((x: StayRoom) => x.isActive !== false)); })
      .catch(() => { if (on) setRooms([]); })
      .finally(() => { if (on) setRoomsReady(true); });
    return () => { on = false; };
  }, [id, wantsRooms]);

  // The whole place, or each room type (its own stock and blocks)
  const isStay = property?.listingType === 'short_term' || isHotel(property);
  useEffect(() => {
    if (!id || !isStay || !roomsReady) return;
    let on = true;
    setReady(false);
    const load = async (rid?: string): Promise<[string, string[]]> => {
      try {
        const r: any = await apiClient.getPropertyAvailability(id, todayKey(), addDays(todayKey(), 366), rid);
        return [rid ?? '', [
          ...(r?.unavailableDates ?? []).flatMap((x: any) => blockedNights(String(x.from), String(x.to))),
          ...(r?.bookedRanges ?? []).flatMap((x: any) => nightsOf(String(x.checkIn).slice(0, 10), String(x.checkOut).slice(0, 10))),
        ]];
      } catch { return [rid ?? '', []]; }
    };
    Promise.all(rooms.length ? rooms.map((r) => load(String(r._id))) : [load()]).then((all) => {
      if (on) { setTaken(Object.fromEntries(all)); setReady(true); }
    });
    return () => { on = false; };
  }, [id, isStay, roomsReady, rooms]);

  const own = useMemo(
    () => (property?.unavailableDates ?? []).flatMap((x: any) => (x?.from && x?.to ? blockedNights(String(x.from), String(x.to)) : [])) as string[],
    [property?.unavailableDates],
  );
  const blockedFor = useMemo(() => {
    const sets = new Map(Object.entries(taken).map(([k, v]) => [k, new Set([...own, ...v])]));
    const none = new Set(own);
    // No room chosen yet: a night is gone only when every room type is full
    const every = rooms.length && sets.size
      ? new Set([...[...sets.values()][0]].filter((k) => [...sets.values()].every((s) => s.has(k))))
      : null;
    return (rid?: string) => (rid ? sets.get(rid) : every ?? sets.get('')) ?? none;
  }, [taken, own, rooms.length]);

  return { rooms, roomsReady, ready, room: rooms.find((r) => String(r._id) === roomId) ?? null, blockedFor };
}
