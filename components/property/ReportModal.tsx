"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import apiClient from "@/lib/api";
import { cn } from "@/lib/utils";
import { X } from '@/components/icons';
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";

// Same reasons as the app (ReportListingSheet): the English value is what the server stores
const REPORT_REASONS = [
  { value: "Inaccurate or misleading", fr: "Inexacte ou trompeuse" },
  { value: "Not a real place", fr: "Ce logement n’existe pas" },
  { value: "Fraud or scam", fr: "Fraude ou arnaque" },
  { value: "Asked to pay outside HoroHouse", fr: "On m’a demandé de payer en dehors de HoroHouse" },
  { value: "Offensive content", fr: "Contenu choquant" },
  { value: "Something else", fr: "Autre chose" },
];

const TEXT = {
  en: {
    title: "Report this listing", why: "Why are you reporting this listing?", details: "Tell us more (optional)",
    submit: "Submit report", sending: "Sending…", done: "Report sent", doneSub: "Thank you. Our team will review this listing.",
    failed: "Your report could not be sent", failedSub: "Check your connection and try again.", close: "Close",
    signIn: "Sign in to report a listing", already: "You already reported this listing. Our team is on it.",
  },
  fr: {
    title: "Signaler cette annonce", why: "Pourquoi signalez-vous cette annonce ?", details: "Dites-nous en plus (facultatif)",
    submit: "Envoyer le signalement", sending: "Envoi…", done: "Signalement envoyé", doneSub: "Merci. Notre équipe va examiner cette annonce.",
    failed: "Votre signalement n’a pas pu être envoyé", failedSub: "Vérifiez votre connexion et réessayez.", close: "Fermer",
    signIn: "Connectez-vous pour signaler une annonce", already: "Vous avez déjà signalé cette annonce. Notre équipe s’en occupe.",
  },
};

interface ReportModalProps {
  propertyId: string;
  open: boolean;
  onClose: () => void;
}

export const ReportModal = ({ propertyId, open, onClose }: ReportModalProps) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const T = language === "fr" ? TEXT.fr : TEXT.en;

  const handleSubmit = async () => {
    if (!selected) return;
    if (!isAuthenticated) {
      toast.error(T.signIn);
      return;
    }
    setIsSubmitting(true);
    try {
      await apiClient.reportProperty(propertyId, {
        reason: selected,
        ...(details.trim() ? { details: details.trim().slice(0, 1000) } : {}),
      });
      toast.success(T.done, { description: T.doneSub });
      handleOpenChange(false);
    } catch (e: any) {
      // The server keeps one open report per person and listing
      if (e?.response?.status === 409) {
        toast.success(T.already);
        handleOpenChange(false);
      } else {
        const msg = e?.response?.status === 400 ? e?.response?.data?.message : undefined;
        toast.error(T.failed, { description: typeof msg === "string" ? msg : T.failedSub });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setSelected(null);
      setDetails("");
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[480px] p-0 rounded-2xl border-line bg-white gap-0 overflow-hidden font-sans antialiased shadow-xl [&>button]:hidden">
        {/* Airbnb-style Header: Close left, Title center */}
        <DialogHeader className="relative flex flex-row items-center justify-center p-6 border-b border-line">
          <button 
            onClick={() => handleOpenChange(false)}
            className="absolute left-6 p-2 -ml-2 rounded-full hover:bg-surface-alt transition-colors active:scale-95"
          >
            <X className="w-5 h-5 text-ink" strokeWidth={2} />
            <span className="sr-only">{T.close}</span>
          </button>
          <DialogTitle className="text-[16px] font-semibold tracking-tight text-ink m-0">
            {T.title}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6">
          <p className="text-[22px] font-semibold text-ink mb-6 leading-tight">
            {T.why}
          </p>

          <div className="space-y-1 max-h-[50vh] overflow-y-auto custom-scrollbar">
            {REPORT_REASONS.map(({ value: reason, fr }) => (
              <button
                key={reason}
                type="button"
                onClick={() => setSelected(reason)}
                className="w-full flex items-center justify-between py-4 border-b border-line last:border-0 group focus:outline-none"
              >
                <span className="text-[16px] text-ink text-left">{language === "fr" ? fr : reason}</span>
                {/* Radio button indicator */}
                <div className={cn(
                  "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors",
                  selected === reason ? "border-ink" : "border-line group-hover:border-ink"
                )}>
                  {selected === reason && (
                    <div className="w-3 h-3 bg-ink rounded-full" />
                  )}
                </div>
              </button>
            ))}

            {selected && (
              <div className="pt-4 pb-2 animate-in fade-in slide-in-from-top-2 duration-200">
                <textarea
                  placeholder={T.details}
                  maxLength={1000}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  className="w-full p-4 text-[16px] text-ink bg-white border border-field rounded-2xl focus:outline-none focus:ring-2 focus:ring-ink focus:border-transparent transition-shadow placeholder:text-ink-muted resize-none"
                  rows={4}
                />
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="p-6 border-t border-line bg-white">
          <button
            onClick={handleSubmit}
            disabled={!selected || isSubmitting}
            className="w-full bg-ink hover:bg-black text-white font-semibold text-[16px] py-3.5 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
          >
            {isSubmitting ? T.sending : T.submit}
          </button>
        </DialogFooter>
      </DialogContent>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #DDDDDD;
          border-radius: 10px;
          border: 2px solid white;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #B0B0B0;
        }
      `}</style>
    </Dialog>
  );
};