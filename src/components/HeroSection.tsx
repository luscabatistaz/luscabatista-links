import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Moon, PawPrint, Shuffle, Volume2, VolumeX } from 'lucide-react';
import { FadeIn } from './FadeIn';
import { Magnet } from './Magnet';
import {
  LivingPortrait,
  LivingPortraitHandle,
} from './LivingPortrait';
import { FloatingSocialOrbit } from './FloatingSocialOrbit';
import { StudioBackground } from './StudioBackground';
import { CustomCursor } from './CustomCursor';
import { SpeechBubble } from './SpeechBubble';
import { PetEasterEgg } from './PetEasterEgg';
import { SOCIAL_LINKS, SocialLinkItem } from '../data/links';
import { soundEngine } from '../utils/soundEngine';

const DEFAULT_TITLE = 'Lusca — Visual & Digital Creator';
const AWAY_TITLE = 'Ei, volta aqui 👀 — Lusca';

const LINK_QUIPS: Record<SocialLinkItem['id'], string> = {
  behance: 'My favorite case studies live here.',
  instagram: 'Fresh drops & daily experiments.',
  github: 'Peek under the hood — code & labs.',
  youtube: 'Hit play — full creative breakdowns.',
  x: 'Unfiltered WIPs & hot takes.',
  linkedin: 'Let’s build something unforgettable.',
};

const AMBIENT_LINES = [
  'Psst... try typing “lusca” or “hyu” on your keyboard.',
  'Tap my cap or the bridge of my glasses.',
  'Grab & stretch my cheek — I dare you.',
  'Found the little paw print yet? 🐾',
  'Hover any link around me to see my vibe.',
];

export const HeroSection: React.FC = () => {
  const portraitRef = useRef<LivingPortraitHandle>(null);
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(false);
  const [partyMode, setPartyMode] = useState(false);
  const [petsOpen, setPetsOpen] = useState(false);
  const [speech, setSpeech] = useState<{
    id: number;
    text: string;
    accent?: string;
  } | null>(null);

  const speechIdRef = useRef(0);
  const speechTimerRef = useRef<number>(0);
  const hoverSpeechTimerRef = useRef<number>(0);
  const partyTimerRef = useRef<number>(0);
  const lastSpokenAtRef = useRef<number>(0);
  const ambientIdxRef = useRef<number>(0);

  // Late Night Mode (00:00 – 05:59 local visitor time)
  const [isLateNight] = useState<boolean>(() => {
    const hour = new Date().getHours();
    return hour >= 0 && hour < 6;
  });

  const say = useCallback(
    (text: string, accent?: string, duration = 3200) => {
      speechIdRef.current += 1;
      lastSpokenAtRef.current = Date.now();
      setSpeech({ id: speechIdRef.current, text, accent });
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = window.setTimeout(() => {
        setSpeech(null);
      }, duration);
    },
    []
  );

  // Opening greeting shortly after page loads
  useEffect(() => {
    const greetingTimer = window.setTimeout(() => {
      say(
        isLateNight
          ? 'Still up? Late night studio vibes.'
          : 'Hey! Drag my face or tap around.',
        '#A3FF12',
        3800
      );
    }, 1500);
    return () => window.clearTimeout(greetingTimer);
  }, [isLateNight, say]);

  // Spontaneous ambient thoughts every ~18s when quiet
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - lastSpokenAtRef.current < 14000) return;
      const line = AMBIENT_LINES[ambientIdxRef.current % AMBIENT_LINES.length];
      ambientIdxRef.current += 1;
      say(line, '#A3FF12', 3600);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [say]);

  // 1. Tab Visibility Reaction (title change on leave + welcome-back surprise on return)
  useEffect(() => {
    let leftAt = 0;
    const onVisibility = () => {
      if (document.hidden) {
        leftAt = Date.now();
        document.title = AWAY_TITLE;
      } else {
        document.title = DEFAULT_TITLE;
        if (leftAt > 0) {
          leftAt = 0;
          portraitRef.current?.triggerWelcomeBack();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.title = DEFAULT_TITLE;
    };
  }, []);

  // 2. Keyboard Easter Eggs: "lusca"/"party" -> Party Mode; "hyu"/"hina"/"dogs"/"pets" -> Summon Hyu & Hina; Escape closes pets
  useEffect(() => {
    let buffer = '';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPetsOpen((prev) => {
          if (prev) say('Hyu & Hina went for a nap 🐾', '#A3FF12', 2200);
          return false;
        });
        return;
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.key.length !== 1 ||
        !/[a-zA-Z]/.test(e.key)
      ) {
        return;
      }
      buffer = (buffer + e.key.toLowerCase()).slice(-10);
      if (buffer.endsWith('lusca') || buffer.endsWith('party')) {
        buffer = '';
        setPartyMode(true);
        portraitRef.current?.triggerParty();
        say('Secret Party Mode unlocked! ⚡', '#A3FF12', 3600);
        window.clearTimeout(partyTimerRef.current);
        partyTimerRef.current = window.setTimeout(() => {
          setPartyMode(false);
        }, 5200);
      } else if (
        buffer.endsWith('hyu') ||
        buffer.endsWith('hina') ||
        buffer.endsWith('dogs') ||
        buffer.endsWith('pets')
      ) {
        buffer = '';
        setPetsOpen(true);
        soundEngine.playBark(1.1);
        say('Meet Hyu & Hina! Pet or boop them 🐾', '#A3FF12', 3600);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(partyTimerRef.current);
    };
  }, [say]);

  const handleTogglePets = () => {
    setPetsOpen((prev) => {
      const next = !prev;
      if (next) {
        soundEngine.playBark(1.08);
        say('Meet Hyu & Hina! Pet or boop them 🐾', '#A3FF12', 3400);
      } else {
        soundEngine.playClick();
        say('Hyu & Hina went for a nap 🐾', '#A3FF12', 2000);
      }
      return next;
    });
  };

  const handleBoopPet = (name: 'Hyu' | 'Hina') => {
    portraitRef.current?.setCardHover('laugh');
    window.setTimeout(() => portraitRef.current?.setCardHover(null), 950);
    if (name === 'Hyu') {
      say('Hyu loves boops — good boy! 🐾', '#F59E0B', 2600);
    } else {
      say('Careful, Hina steals the spotlight! 🎀', '#FF4FA3', 2600);
    }
  };

  const handleToggleSound = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
    say(nextMuted ? 'Muted. Silent studio mode.' : 'Sound on! Try poking me.', '#A3FF12', 2200);
  };

  const handleCopyLink = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      say('Link copied — share the vibe!', '#A3FF12', 2400);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="top"
      className="relative flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#0C0C0C]"
    >
      {/* Context-aware Custom Cursor (desktop fine pointers only) */}
      <CustomCursor />

      {/* Minimalist Obsidian Grid Backdrop (pulses lime in Party Mode) */}
      <StudioBackground partyMode={partyMode} />

      {/* Top Studio Bar */}
      <FadeIn delay={0} y={-16} className="relative z-30 w-full">
        <header className="mx-auto flex w-full max-w-[115rem] items-center justify-between gap-3 px-5 pt-4 sm:px-6 sm:pt-6 md:grid md:grid-cols-3 md:px-10 md:pt-7">
          {/* Left: Status Pill */}
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 backdrop-blur-md sm:px-3.5 md:justify-self-start">
            {isLateNight ? (
              <>
                <Moon className="h-3 w-3 text-[#A3FF12]" />
                <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#A3FF12]/90 sm:text-[11px]">
                  Late Night Mode
                </span>
              </>
            ) : (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#A3FF12] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#A3FF12]" />
                </span>
                <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#D7E2EA]/80 md:hidden">
                  @luscabatistaz
                </span>
                <span className="hidden text-[11px] font-medium uppercase tracking-[0.22em] text-[#D7E2EA]/80 md:inline">
                  Visual &amp; Digital Creator
                </span>
              </>
            )}
          </div>

          {/* Center: Handle — mathematically dead-center on desktop */}
          <span className="hidden text-center text-xs font-medium uppercase tracking-[0.34em] text-[#D7E2EA]/40 md:block md:justify-self-center">
            @luscabatistaz
          </span>

          {/* Right: Discreet Sound Toggle + Clean Copy Link Pill */}
          <div className="flex w-fit items-center gap-2 md:justify-self-end">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={muted ? 'Unmute micro-sounds' : 'Mute micro-sounds'}
              title={muted ? 'Sound Off' : 'Sound On'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 sm:h-9 sm:w-9 ${
                muted
                  ? 'border-white/10 bg-white/[0.02] text-[#D7E2EA]/40 hover:border-white/25 hover:text-[#D7E2EA]'
                  : 'border-white/15 bg-white/[0.04] text-[#A3FF12] hover:border-[#A3FF12]/60 hover:bg-white/[0.08]'
              }`}
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#D7E2EA]/85 backdrop-blur-md transition-all duration-200 hover:border-[#A3FF12]/60 hover:bg-white/[0.07] hover:text-white sm:px-4 sm:text-[11px]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#A3FF12]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </header>
      </FadeIn>

      {/* Massive Metallic Hero Heading */}
      <div className="pointer-events-none relative z-0 flex w-full flex-1 flex-col items-center justify-start overflow-hidden px-2">
        <FadeIn delay={0.12} y={32} className="w-full text-center">
          {/* Mobile: Giant 2-line poster headline behind 3D portrait */}
          <h1 className="hero-heading mt-3 flex w-full flex-col items-center text-center font-black uppercase leading-[0.83] tracking-tight md:hidden">
            <span className="text-[21vw] sm:text-[18vw]">Hi, i&apos;m</span>
            <span className="text-[29.5vw] sm:text-[24vw]">lusca</span>
          </h1>

          {/* Desktop: Massive single-line headline sitting boldly behind the 3D portrait */}
          <h1
            aria-hidden="true"
            className="hero-heading hero-title-desktop hidden w-full whitespace-nowrap text-center font-black uppercase leading-[0.9] tracking-tight md:mt-2 md:block"
          >
            Hi, i&apos;m lusca
          </h1>
        </FadeIn>
      </div>

      {/* Centered Interactive 3D Living Portrait (z-10, cleanly IN FRONT of the heading!) */}
      <LivingPortrait
        ref={portraitRef}
        onStatusToast={(line) => say(line, '#A3FF12', 3100)}
        lateNight={isLateNight}
      />

      {/* Secret 3D Pets Easter Egg — Hyu & Hina */}
      <PetEasterEgg open={petsOpen} onBoopPet={handleBoopPet} />

      {/* Floating Frosted-Glass Speech Bubble */}
      <SpeechBubble message={speech} />

      {/* Desktop Orbital Constellation + Mobile Curved Arc & Spotlight Card */}
      <FloatingSocialOrbit
        items={SOCIAL_LINKS}
        partyMode={partyMode}
        onHoverStart={(card) => {
          portraitRef.current?.setCardHover(card.reaction);
          window.clearTimeout(hoverSpeechTimerRef.current);
          hoverSpeechTimerRef.current = window.setTimeout(() => {
            say(LINK_QUIPS[card.id], card.accent, 2800);
          }, 300);
        }}
        onHoverEnd={() => {
          window.clearTimeout(hoverSpeechTimerRef.current);
          portraitRef.current?.setCardHover(null);
        }}
      />

      {/* Bottom Bar — Centered Editorial Footer + Surprise Button */}
      <footer className="relative z-30 mx-auto flex w-full max-w-[115rem] flex-col items-center gap-3 px-5 pb-5 pt-2 sm:px-6 sm:pb-6 md:grid md:grid-cols-3 md:items-end md:px-10 md:pb-8">
        {/* Left: Quiet studio mark + discreet 🐾 secret paw trigger */}
        <FadeIn
          delay={0.35}
          y={16}
          className="hidden items-center gap-3 text-[10px] font-light uppercase tracking-[0.24em] text-[#D7E2EA]/35 md:flex md:justify-self-start"
        >
          <span>&copy; 2026 Lusca</span>
          <button
            type="button"
            onClick={handleTogglePets}
            aria-label={petsOpen ? 'Hide Hyu and Hina' : 'Meet Hyu and Hina'}
            aria-pressed={petsOpen}
            title="🐾 Hyu & Hina"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] tracking-[0.16em] transition-all duration-200 ${
              petsOpen
                ? 'border-[#A3FF12]/60 bg-[#A3FF12]/15 text-[#A3FF12]'
                : 'border-white/10 bg-white/[0.02] text-[#D7E2EA]/40 hover:border-white/30 hover:text-white'
            }`}
          >
            <PawPrint className="h-3 w-3" />
            <span>{petsOpen ? 'Hyu & Hina' : '???'}</span>
          </button>
        </FadeIn>

        {/* Center: Centered Editorial Bio + Sculpted Interaction Hint Pill */}
        <FadeIn
          delay={0.35}
          y={18}
          className="flex flex-col items-center gap-2.5 text-center md:justify-self-center"
        >
          <p className="hidden max-w-[440px] text-xs font-light uppercase leading-relaxed tracking-[0.16em] text-[#D7E2EA]/75 md:block lg:text-[13px]">
            A visual creator crafting{' '}
            <span className="font-medium text-white">bold digital worlds</span>{' '}
            &amp; unforgettable design
          </p>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.025] px-3.5 py-1 text-[9.5px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/60 backdrop-blur-md sm:text-[10px]">
            <span className="md:hidden">Tap or drag my 3D face</span>
            <span className="hidden items-center gap-2 md:inline-flex">
              <span>Drag face</span>
              <span className="h-1 w-1 rounded-full bg-[#A3FF12]" />
              <span>Tap cap, glasses, nose &amp; mouth</span>
            </span>
          </div>
        </FadeIn>

        {/* Right: Mobile Paw Trigger + Surprise Button */}
        <FadeIn
          delay={0.45}
          y={18}
          className="flex shrink-0 items-center gap-2 md:justify-self-end"
        >
          <button
            type="button"
            onClick={handleTogglePets}
            aria-label={petsOpen ? 'Hide Hyu and Hina' : 'Meet Hyu and Hina'}
            aria-pressed={petsOpen}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-xl transition-all active:scale-90 md:hidden ${
              petsOpen
                ? 'border-[#A3FF12] bg-[#A3FF12]/15 text-[#A3FF12]'
                : 'border-white/15 bg-[#121410]/90 text-[#D7E2EA]/70'
            }`}
          >
            <PawPrint className="h-4 w-4" />
          </button>

          <Magnet padding={45} magnetStrength={4.5}>
            <button
              type="button"
              onClick={() => portraitRef.current?.triggerSurprise()}
              className="surprise-btn inline-flex items-center gap-2 rounded-full border border-[#A3FF12]/55 bg-[#121410]/90 px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-white backdrop-blur-xl transition-all duration-200 hover:border-[#A3FF12] hover:bg-[#A3FF12] hover:text-[#0C0C0C] active:scale-95 sm:gap-2.5 sm:px-7 sm:py-3.5 sm:text-sm"
            >
              <Shuffle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Surprise</span>
            </button>
          </Magnet>
        </FadeIn>
      </footer>
    </section>
  );
};
