'use client';

// Verify your identity, as in the app: one photo of an ID, seen only by the HoroHouse team.
import { Loader } from '@/components/brand/Loader';
import { useEffect, useState } from 'react';
import { ImagePlus, Lock } from '@/components/icons';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { Notice } from '@/components/reserve/parts';
import { Empty, blackBtn, quietBtn, Skeleton } from './ui';

type Status = 'unverified' | 'pending' | 'verified' | 'rejected';
type DocType = 'national_id' | 'passport' | 'residence_permit' | 'driving_licence';
interface MyIdentity { status: Status; documentType?: DocType; rejectionReason?: string }

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const MAX_BYTES = 10 * 1024 * 1024;

const TEXT = {
  en: {
    title: 'Verify your identity', verifiedTitle: 'Your identity is verified', verifiedBody: 'Hosts see a verified badge on your profile.',
    pendingTitle: 'We are checking your ID', pendingBody: 'Usually within a day. We’ll send you a notification.',
    rejected: 'Your last photo was not accepted.', introTitle: 'Add a photo of your ID',
    introBody: 'Hosts trust verified guests more, and some listings only allow Instant Book for them. Only the HoroHouse team sees your document — never hosts.',
    docType: 'Type of document', photo: 'Photo', tips: 'Whole document visible, sharp, no glare. Your name and photo must be readable.',
    choose: 'Choose a photo', another: 'Choose another photo', submit: 'Send for review', sent: 'Sent for review',
    sendError: 'Could not send the photo', badType: 'Use a JPG, PNG, WebP or HEIC photo.', tooBig: 'This photo is over 10 MB.',
    privateNote: 'Only the HoroHouse team sees your document. Hosts only see the verified badge.',
    docs: { national_id: 'National ID card', passport: 'Passport', residence_permit: 'Residence permit', driving_licence: 'Driving licence' } as Record<DocType, string>,
  },
  fr: {
    title: 'Vérifier votre identité', verifiedTitle: 'Votre identité est vérifiée', verifiedBody: 'Les hôtes voient un badge vérifié sur votre profil.',
    pendingTitle: 'Nous vérifions votre pièce', pendingBody: 'Généralement sous 24 h. Vous recevrez une notification.',
    rejected: 'Votre dernière photo n’a pas été acceptée.', introTitle: 'Ajoutez une photo de votre pièce d’identité',
    introBody: 'Les hôtes font davantage confiance aux voyageurs vérifiés, et certaines annonces leur réservent la réservation instantanée. Seule l’équipe HoroHouse voit votre document — jamais les hôtes.',
    docType: 'Type de document', photo: 'Photo', tips: 'Document entier, net, sans reflet. Votre nom et votre photo doivent être lisibles.',
    choose: 'Choisir une photo', another: 'Choisir une autre photo', submit: 'Envoyer pour vérification', sent: 'Envoyée pour vérification',
    sendError: 'Impossible d’envoyer la photo', badType: 'Utilisez une photo JPG, PNG, WebP ou HEIC.', tooBig: 'Cette photo dépasse 10 Mo.',
    privateNote: 'Seule l’équipe HoroHouse voit votre document. Les hôtes ne voient que le badge vérifié.',
    docs: { national_id: 'Carte nationale d’identité (CNI)', passport: 'Passeport', residence_permit: 'Carte de séjour', driving_licence: 'Permis de conduire' } as Record<DocType, string>,
  },
};

const unwrap = (r: any) => (r && r.data !== undefined && !r.status ? r.data : r);

export default function Identity() {
  const { language } = useLanguage();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;
  const [me, setMe] = useState<MyIdentity | null>(null);
  const [docType, setDocType] = useState<DocType>('national_id');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiClient.request({ method: 'GET', url: '/trust/me/identity' }).then((r) => setMe(unwrap(r))).catch(() => setMe({ status: 'unverified' }));
  }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (f?: File | null) => {
    if (!f) return;
    if (!TYPES.includes(f.type.toLowerCase())) { toast.error(T.badType); return; }
    if (f.size > MAX_BYTES) { toast.error(T.tooBig); return; }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const r = await apiClient.request({ method: 'POST', url: `/trust/me/identity?documentType=${docType}`, data: form, headers: { 'Content-Type': 'multipart/form-data' } } as any);
      setMe(unwrap(r) ?? { status: 'pending' });
      setFile(null);
      toast.success(T.sent);
    } catch (e) {
      toast.error(errorMessage(e, T.sendError));
    } finally {
      setBusy(false);
    }
  };

  if (!me) return <Skeleton rows={3} />;
  if (me.status === 'verified') return <Empty art="shield" title={T.verifiedTitle} sub={T.verifiedBody} />;
  if (me.status === 'pending') return <Empty art="clock" title={T.pendingTitle} sub={T.pendingBody} />;

  return (
    <div>
      <h2 className="text-[20px] font-bold tracking-[-0.02em]">{T.introTitle}</h2>
      <p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{T.introBody}</p>
      {me.status === 'rejected' && <Notice className="mt-4">{T.rejected}{me.rejectionReason ? ` ${me.rejectionReason}` : ''}</Notice>}
      <p id="doc-type" className="mb-3 mt-7 text-[16px] font-semibold">{T.docType}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-labelledby="doc-type">
        {(Object.keys(T.docs) as DocType[]).map((d) => (
          <button key={d} type="button" role="radio" aria-checked={docType === d} onClick={() => setDocType(d)} className={cn('rounded-[18px] border px-5 py-4 text-left text-[15px] font-medium transition-colors', docType === d ? 'border-ink bg-surface-alt ring-1 ring-ink' : 'border-line-strong hover:border-ink')}>{T.docs[d]}</button>
        ))}
      </div>
      <p className="mt-7 text-[16px] font-semibold">{T.photo}</p>
      <p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{T.tips}</p>
      {preview && <img src={preview} alt="" className="mt-4 max-h-[300px] w-full rounded-[20px] bg-surface-alt object-contain" />}
      <label className={cn(quietBtn, 'mt-4 cursor-pointer focus-within:ring-2 focus-within:ring-ink')}>
        <ImagePlus className="h-4 w-4" />{file ? T.another : T.choose}
        <input type="file" accept={TYPES.join(',')} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <p className="mt-6 flex items-start gap-2 text-[13px] leading-5 text-ink-muted"><Lock className="mt-0.5 h-4 w-4 shrink-0" />{T.privateNote}</p>
      <button type="button" disabled={!file || busy} onClick={() => void submit()} className={cn(blackBtn, 'mt-5 max-sm:w-full')}>{busy && <Loader className="text-current" />}{T.submit}</button>
    </div>
  );
}
