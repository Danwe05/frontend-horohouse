"use client"

import { Loader } from '@/components/brand/Loader';
import React, { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import apiClient from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Clock, Calendar as CalendarIcon, User, Mail, Phone, MessageSquare, CheckCircle2, MapPin, Building2, ChevronLeft,
  X, Video,
} from '@/components/icons';
import { cn } from "@/lib/utils";
import { useLanguage } from '@/contexts/LanguageContext';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyId: string;
  propertyTitle?: string;
  propertyAddress?: string;
  agentId?: string;
  agentName?: string;
  initialDate?: Date;
  onScheduled?: () => void;
}

const timeslots = [
  { time: "09:00", label: "9:00 AM", period: "morning" },
  { time: "10:00", label: "10:00 AM", period: "morning" },
  { time: "11:00", label: "11:00 AM", period: "morning" },
  { time: "12:00", label: "12:00 PM", period: "afternoon" },
  { time: "13:00", label: "1:00 PM", period: "afternoon" },
  { time: "14:00", label: "2:00 PM", period: "afternoon" },
  { time: "15:00", label: "3:00 PM", period: "afternoon" },
  { time: "16:00", label: "4:00 PM", period: "afternoon" },
  { time: "17:00", label: "5:00 PM", period: "evening" },
];

const tourTypes = [
  { id: "in-person", label: "In-person", icon: Building2, description: "Visit the property" },
  { id: "virtual", label: "Video chat", icon: Video, description: "Take a virtual tour" },
  { id: "phone-call", label: "Phone call", icon: Phone, description: "Talk it through by phone" },
];

export default function ScheduleTourModal({
  open,
  onOpenChange,
  propertyId,
  propertyTitle,
  propertyAddress,
  agentId,
  agentName,
  initialDate,
  onScheduled
}: Props) {
  const { t } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const [step, setStep] = useState<"type" | "datetime" | "details">("type");
  const [tourType, setTourType] = useState<string>("in-person");
  const [date, setDate] = useState<Date | undefined>(initialDate ?? new Date());
  const [time, setTime] = useState<string>(timeslots[1].time);
  const [name, setName] = useState<string>(user?.name ?? "");
  const [email, setEmail] = useState<string>(user?.email ?? "");
  const [phone, setPhone] = useState<string>(/^(google_|temp_)/.test(String(user?.phoneNumber ?? "")) ? "" : (user?.phoneNumber ?? ""));
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (open) {
      setStep("type");
      setSuccess(false);
      setName(user?.name ?? "");
      setEmail(user?.email ?? "");
      setPhone(/^(google_|temp_)/.test(String(user?.phoneNumber ?? "")) ? "" : (user?.phoneNumber ?? ""));
      setDate(initialDate ?? new Date());
      setTime(timeslots[1].time);
      setTourType("in-person");
      setMessage("");
    }
  }, [open, user, initialDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated) {
      toast.error("Login required", { description: "Please log in to schedule a tour." });
      return;
    }

    if (!date) {
      toast.error("Date required", { description: "Please select a date." });
      return;
    }

    setLoading(true);

    try {
      const payload = {
        propertyId,
        // The picked day as typed ("YYYY-MM-DD"): the server reads it with the time as
        // Cameroon time. toISOString() could move it to the day before.
        viewingDate: format(date, 'yyyy-MM-dd'),
        viewingTime: time,
        tourType,
        name,
        email,
        phone,
        message,
      };

      await apiClient.scheduleTour(payload as any);

      setSuccess(true);
      setTimeout(() => {
        onOpenChange(false);
        onScheduled?.();
      }, 3000);
    } catch (err: any) {
      console.error('Schedule tour error:', err);
      toast.error("Failed to schedule tour", {
        description: err?.response?.data?.message || "Please try again later."
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step === "details") setStep("datetime");
    else if (step === "datetime") setStep("type");
  };

  const canProceedToDateTime = tourType !== "";
  const canProceedToDetails = date !== undefined && time !== "";

  const inputClasses = "flex h-14 w-full rounded-2xl border border-field bg-white px-4 py-2 text-[16px] text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:border-transparent transition-all";

  // ─── SUCCESS STATE ───
  if (success) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden bg-white border-0 sm:rounded-2xl">
          <div className="flex items-center justify-end px-6 py-4 border-b border-line">
            <button aria-label={t('a11y.close')} onClick={() => onOpenChange(false)} className="p-2 -mr-2 rounded-full hover:bg-surface-alt transition-colors">
              <X className="w-5 h-5 text-ink" />
            </button>
          </div>
          <div className="flex flex-col items-center justify-center p-8 text-center animate-in zoom-in-95 duration-300">
            <div className="w-16 h-16 bg-[#EBFBF0] rounded-full flex items-center justify-center mb-6">
              <CheckCircle2 className="w-8 h-8 text-[#008A05] stroke-[2.5]" />
            </div>
            <h3 className="text-[26px] font-semibold text-ink mb-2 tracking-tight">Tour scheduled</h3>
            <p className="text-[16px] text-ink-muted mb-8 leading-relaxed max-w-[300px]">
              We've let {agentName || "the agent"} know you'd like to tour this property. They will contact you shortly to confirm.
            </p>
            
            <div className="w-full bg-surface-alt border border-line rounded-2xl p-5 space-y-3 text-left mb-2">
              <div className="flex items-center gap-3 text-[15px] text-ink">
                <CalendarIcon className="w-5 h-5 text-ink-muted" />
                <span className="font-semibold">{date && format(date, "EEEE, MMMM d")} at {timeslots.find(t => t.time === time)?.label}</span>
              </div>
              <div className="flex items-center gap-3 text-[15px] text-ink">
                {tourType === "virtual" ? <Video className="w-5 h-5 text-ink-muted" /> : <Building2 className="w-5 h-5 text-ink-muted" />}
                <span>{tourTypes.find(t => t.id === tourType)?.label}</span>
              </div>
              {propertyAddress && tourType === "in-person" && (
                <div className="flex items-start gap-3 text-[15px] text-ink">
                  <MapPin className="w-5 h-5 text-ink-muted shrink-0 mt-0.5" />
                  <span>{propertyAddress}</span>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // ─── MAIN FLOW ───
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden bg-white border-0 sm:rounded-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <button 
            onClick={step === "type" ? () => onOpenChange(false) : handleBack} 
            className="p-2 -ml-2 rounded-full hover:bg-surface-alt transition-colors"
          >
            {step === "type" ? <X className="w-5 h-5 text-ink" /> : <ChevronLeft className="w-5 h-5 text-ink" />}
          </button>
          <h2 className="text-[16px] font-bold text-ink">Request a tour</h2>
          <div className="w-9" /> {/* Spacer for centering */}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          
          {/* Header Context */}
          <div className="mb-8">
            <h3 className="text-[26px] font-semibold text-ink tracking-tight mb-2">
              {step === "type" && "How would you like to tour?"}
              {step === "datetime" && "When would you like to tour?"}
              {step === "details" && "Review your details"}
            </h3>
            {propertyTitle && (
              <p className="text-[15px] text-ink-muted truncate">{propertyTitle}</p>
            )}
          </div>

          {/* STEP 1: Tour Type */}
          {step === "type" && (
            <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
              {tourTypes.map((type) => (
                <button
                  key={type.id}
                  onClick={() => setTourType(type.id)}
                  className={cn(
                    "w-full flex items-center justify-between p-5 rounded-2xl border text-left transition-all",
                    tourType === type.id 
                      ? "border-ink bg-surface-alt shadow-[0_0_0_1px_#222222]" 
                      : "border-line hover:border-ink"
                  )}
                >
                  <div className="flex items-center gap-4">
                    <type.icon className={cn("w-6 h-6", tourType === type.id ? "text-ink" : "text-ink-muted")} />
                    <div>
                      <div className="text-[16px] font-semibold text-ink">{type.label}</div>
                      <div className="text-[14px] text-ink-muted mt-0.5">{type.description}</div>
                    </div>
                  </div>
                  <div className={cn("w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors", tourType === type.id ? "border-ink bg-ink" : "border-line")}>
                    {tourType === type.id && <div className="w-2 h-2 bg-white rounded-full" />}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* STEP 2: Date & Time */}
          {step === "datetime" && (
            <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
              
              <div>
                <Label className="text-[16px] font-semibold text-ink mb-4 block">Select a date</Label>
                <div className="flex justify-center border border-line rounded-2xl p-4">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => { if (d) setDate(d); }}
                    disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                    className="p-0 font-sans"
                  />
                </div>
              </div>

              <div>
                <Label className="text-[16px] font-semibold text-ink mb-4 block">Select a time</Label>
                <div className="grid grid-cols-3 gap-3">
                  {timeslots.map((slot) => (
                    <button
                      key={slot.time}
                      onClick={() => setTime(slot.time)}
                      className={cn(
                        "h-12 rounded-2xl text-[14px] font-semibold border transition-all",
                        slot.time === time
                          ? "border-ink bg-ink text-white shadow-md"
                          : "border-line bg-white text-ink hover:border-ink"
                      )}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Contact Details */}
          {step === "details" && (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
              
              {/* Summary Card */}
              <div className="bg-surface-alt border border-line rounded-2xl p-5 space-y-3 mb-6">
                <div className="flex justify-between items-center text-[15px]">
                  <span className="text-ink-muted">Tour type</span>
                  <span className="font-semibold text-ink">{tourTypes.find(t => t.id === tourType)?.label}</span>
                </div>
                <div className="flex justify-between items-center text-[15px]">
                  <span className="text-ink-muted">Date & Time</span>
                  <span className="font-semibold text-ink">
                    {date && format(date, "MMM d, yyyy")} · {timeslots.find(t => t.time === time)?.label}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <Label className="text-[15px] font-semibold text-ink mb-2 block">Full legal name</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. John Doe"
                    required
                    className={inputClasses}
                  />
                </div>

                <div>
                  <Label className="text-[15px] font-semibold text-ink mb-2 block">Phone number</Label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +237 600 000 000"
                    required
                    className={inputClasses}
                  />
                </div>

                <div>
                  <Label className="text-[15px] font-semibold text-ink mb-2 block">Email address</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. john@example.com"
                    required
                    className={inputClasses}
                  />
                </div>

                <div>
                  <Label className="text-[15px] font-semibold text-ink mb-2 block">Message to agent (optional)</Label>
                  <Textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Any specific questions or requirements?"
                    className="w-full px-4 py-3 border border-field rounded-2xl focus:outline-none focus:ring-2 focus:ring-ink focus:border-transparent resize-none text-[16px] text-ink placeholder:text-ink-muted min-h-[100px] transition-all"
                  />
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-line bg-white">
          {step === "type" && (
            <Button
              onClick={() => setStep("datetime")}
              disabled={!canProceedToDateTime}
              className="w-full h-14 rounded-lg bg-ink hover:bg-black text-white font-semibold text-[16px] transition-colors"
            >
              Continue
            </Button>
          )}

          {step === "datetime" && (
            <Button
              onClick={() => setStep("details")}
              disabled={!canProceedToDetails}
              className="w-full h-14 rounded-lg bg-ink hover:bg-black text-white font-semibold text-[16px] transition-colors"
            >
              Next
            </Button>
          )}

          {step === "details" && (
            <Button
              onClick={handleSubmit}
              disabled={loading || !name || !email || !phone}
              className="w-full h-14 rounded-lg bg-ink hover:bg-black text-white font-semibold text-[16px] transition-colors active:scale-[0.98] flex items-center justify-center"
            >
              {loading ? <Loader className="text-current" /> : "Request tour"}
            </Button>
          )}
        </div>

      </DialogContent>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #DDDDDD;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #B0B0B0;
        }
      `}</style>
    </Dialog>
  );
}