import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { User, ChevronRight, Accessibility, Heart, Users, MapPin } from "lucide-react";
import { EvacueeProfile, AgeGroup, MobilityStatus, HealthCondition, GroupSize, getAgeGroup } from "@/lib/evacuation-types";

interface ProfileSetupProps {
  onComplete: (profile: EvacueeProfile) => void;
}

const STEPS = ["Age", "Mobility", "Health", "Group"];

const MOBILITY_OPTIONS: { value: MobilityStatus; label: string; icon: string }[] = [
  { value: "normal", label: "Normal mobility", icon: "🚶" },
  { value: "limited", label: "Limited mobility", icon: "🦯" },
  { value: "wheelchair", label: "Wheelchair user", icon: "♿" },
  { value: "injured", label: "Injured", icon: "🩹" },
];

const HEALTH_OPTIONS: { value: HealthCondition; label: string; icon: string }[] = [
  { value: "none", label: "No conditions", icon: "✓" },
  { value: "heart", label: "Heart problems", icon: "❤️" },
  { value: "asthma", label: "Asthma / Breathing", icon: "🫁" },
  { value: "diabetes", label: "Diabetes", icon: "💉" },
  { value: "pregnancy", label: "Pregnancy", icon: "🤰" },
  { value: "other", label: "Other condition", icon: "🏥" },
];

const GROUP_OPTIONS: { value: GroupSize; label: string; count: number }[] = [
  { value: "individual", label: "Just me", count: 1 },
  { value: "family", label: "Family (2–5)", count: 3 },
  { value: "group", label: "Group (6+)", count: 8 },
];

export default function ProfileSetup({ onComplete }: ProfileSetupProps) {
  const [step, setStep] = useState(0);
  const [age, setAge] = useState(30);
  const [mobility, setMobility] = useState<MobilityStatus>("normal");
  const [health, setHealth] = useState<HealthCondition[]>([]);
  const [groupSize, setGroupSize] = useState<GroupSize>("individual");
  const [groupCount, setGroupCount] = useState(1);

  const toggleHealth = (c: HealthCondition) => {
    if (c === "none") {
      setHealth(["none"]);
      return;
    }
    setHealth(prev => {
      const without = prev.filter(h => h !== "none");
      return without.includes(c) ? without.filter(h => h !== c) : [...without, c];
    });
  };

  const handleComplete = () => {
    onComplete({
      age,
      ageGroup: getAgeGroup(age),
      mobility,
      healthConditions: health.length === 0 ? ["none"] : health,
      groupSize,
      groupCount,
    });
  };

  const canProceed = step < 3 || groupSize !== undefined;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="px-4 pt-6 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
            <MapPin className="w-4 h-4 text-primary" />
          </div>
          <span className="font-mono text-xs text-muted-foreground tracking-wider uppercase">EvacGuard AI</span>
        </div>
        <h1 className="text-2xl font-bold mt-3">Quick Profile Setup</h1>
        <p className="text-sm text-muted-foreground mt-1">We need this to find your safest route</p>
      </div>

      {/* Step indicator */}
      <div className="px-4 flex gap-2 mb-6">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1 flex flex-col items-center gap-1">
            <div className={`h-1 w-full rounded-full transition-colors ${i <= step ? "bg-primary" : "bg-muted"}`} />
            <span className={`text-[10px] font-mono uppercase tracking-wider ${i <= step ? "text-primary" : "text-muted-foreground"}`}>{s}</span>
          </div>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 px-4 overflow-y-auto">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div key="age" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-6">
              <div className="flex items-center gap-3">
                <User className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold">How old are you?</h2>
              </div>
              <div className="text-center">
                <div className="text-6xl font-bold font-mono text-primary mb-2">{age}</div>
                <div className="text-sm font-mono text-muted-foreground">
                  Age group: <span className="text-foreground">{getAgeGroup(age)}</span>
                </div>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={age}
                onChange={e => setAge(Number(e.target.value))}
                className="w-full h-3 rounded-full appearance-none bg-muted cursor-pointer accent-primary"
              />
              <div className="flex justify-between text-xs text-muted-foreground font-mono">
                <span>5</span><span>50</span><span>100</span>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div key="mobility" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-4">
              <div className="flex items-center gap-3">
                <Accessibility className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold">Mobility status</h2>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {MOBILITY_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setMobility(opt.value)}
                    className={`flex items-center gap-4 p-4 rounded-lg border-2 transition-all text-left ${
                      mobility === opt.value
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:border-muted-foreground/30"
                    }`}
                  >
                    <span className="text-2xl">{opt.icon}</span>
                    <span className="font-medium">{opt.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="health" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-4">
              <div className="flex items-center gap-3">
                <Heart className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold">Health conditions</h2>
              </div>
              <p className="text-sm text-muted-foreground">Select all that apply</p>
              <div className="grid grid-cols-2 gap-3">
                {HEALTH_OPTIONS.map(opt => {
                  const selected = health.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      onClick={() => toggleHealth(opt.value)}
                      className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${
                        selected
                          ? "border-primary bg-primary/10"
                          : "border-border bg-card hover:border-muted-foreground/30"
                      }`}
                    >
                      <span className="text-xl">{opt.icon}</span>
                      <span className="text-xs font-medium text-center">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="group" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-4">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold">Group size</h2>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {GROUP_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => { setGroupSize(opt.value); setGroupCount(opt.count); }}
                    className={`flex items-center gap-4 p-4 rounded-lg border-2 transition-all text-left ${
                      groupSize === opt.value
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:border-muted-foreground/30"
                    }`}
                  >
                    <Users className={`w-5 h-5 ${groupSize === opt.value ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="font-medium">{opt.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom actions */}
      <div className="p-4 flex gap-3">
        {step > 0 && (
          <button
            onClick={() => setStep(s => s - 1)}
            className="px-6 py-4 rounded-lg bg-secondary text-secondary-foreground font-semibold"
          >
            Back
          </button>
        )}
        <button
          onClick={() => (step < 3 ? setStep(s => s + 1) : handleComplete())}
          disabled={!canProceed}
          className="flex-1 py-4 rounded-lg bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center gap-2 glow-primary disabled:opacity-40"
        >
          {step < 3 ? "Continue" : "Find My Safe Route"}
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
