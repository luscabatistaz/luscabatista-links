import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { soundEngine } from '../utils/soundEngine';

interface PetConfig {
  id: 'hyu' | 'hina';
  name: string;
  accent: string;
  pitch: number;
  side: 'left' | 'right';
  barks: string[];
  petNote: string;
  restRotate: number;
}

const PETS: PetConfig[] = [
  {
    id: 'hyu',
    name: 'Hyu',
    accent: '#F59E0B',
    pitch: 0.96,
    side: 'left',
    barks: ['Arf! 🐾', 'Boop!', 'More pets!', 'Woof!'],
    petNote: 'Hyu ♡',
    restRotate: -4,
  },
  {
    id: 'hina',
    name: 'Hina',
    accent: '#FF4FA3',
    pitch: 1.24,
    side: 'right',
    barks: ['Yip! 💖', 'Hi!! 🎀', 'Boop me!', 'Arf arf!'],
    petNote: 'Hina ♡',
    restRotate: 4,
  },
];

interface PetCharacterProps {
  pet: PetConfig;
  onBoop: (pet: PetConfig) => void;
}

const PetCharacter: React.FC<PetCharacterProps> = ({ pet, onBoop }) => {
  const [hovered, setHovered] = useState(false);
  const [barking, setBarking] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [hearts, setHearts] = useState<number[]>([]);
  const barkIdxRef = useRef(0);
  const barkTimerRef = useRef<number>(0);

  useEffect(() => {
    return () => window.clearTimeout(barkTimerRef.current);
  }, []);

  const spawnHeart = () => {
    const id = Date.now() + Math.random();
    setHearts((prev) => [...prev.slice(-3), id]);
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h !== id));
    }, 950);
  };

  const handleEnter = () => {
    setHovered(true);
    soundEngine.playPetSparkle();
    spawnHeart();
  };

  const handleLeave = () => {
    setHovered(false);
  };

  const handleClick = () => {
    setBarking(true);
    soundEngine.playBark(pet.pitch);
    spawnHeart();
    const line = pet.barks[barkIdxRef.current % pet.barks.length];
    barkIdxRef.current += 1;
    setBubble(line);
    onBoop(pet);

    window.clearTimeout(barkTimerRef.current);
    barkTimerRef.current = window.setTimeout(() => {
      setBarking(false);
      setBubble(null);
    }, 1050);
  };

  const activePose = barking ? 'bark' : hovered ? 'happy' : 'rest';

  const posClass =
    pet.side === 'left'
      ? 'left-1 top-[41%] w-[104px] sm:left-4 sm:w-[126px] md:left-[calc(50%-clamp(215px,21vw,340px))] md:top-[62%] md:w-[clamp(140px,19vh,195px)]'
      : 'right-1 top-[41%] w-[104px] sm:right-4 sm:w-[126px] md:right-[calc(50%-clamp(215px,21vw,340px))] md:top-[62%] md:w-[clamp(140px,19vh,195px)]';

  return (
    <div
      className={`pointer-events-auto absolute z-[25] -translate-y-1/2 select-none ${posClass}`}
    >
      <motion.div
        initial={{
          opacity: 0,
          scale: 0.4,
          y: 60,
          x: pet.side === 'left' ? -30 : 30,
        }}
        animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
        exit={{
          opacity: 0,
          scale: 0.5,
          y: 40,
          transition: { duration: 0.25 },
        }}
        transition={{
          type: 'spring',
          stiffness: 320,
          damping: 20,
          delay: pet.side === 'left' ? 0.04 : 0.14,
        }}
      >
      {/* Gentle zero-gravity bobbing & boop hop */}
      <motion.div
        animate={
          barking
            ? { y: [0, -20, 0], scale: [1, 1.12, 0.96, 1], rotate: [0, pet.side === 'left' ? -9 : 9, 0] }
            : hovered
              ? { y: -4, scale: 1.07, rotate: [pet.restRotate - 3, pet.restRotate + 3, pet.restRotate - 3] }
              : {
                  y: [-5, 5, -5],
                  rotate: [pet.restRotate - 1.5, pet.restRotate + 1.5, pet.restRotate - 1.5],
                  scale: 1,
                }
        }
        transition={
          barking
            ? { duration: 0.42, ease: 'easeOut' }
            : hovered
              ? { rotate: { duration: 0.55, repeat: Infinity, ease: 'easeInOut' }, scale: { duration: 0.2 } }
              : {
                  duration: pet.side === 'left' ? 4.2 : 4.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
        }
        className="relative"
      >
        {/* Rising floating hearts on pet/boop */}
        <div className="pointer-events-none absolute inset-x-0 -top-4 flex justify-center">
          <AnimatePresence>
            {hearts.map((id) => (
              <motion.span
                key={id}
                initial={{ opacity: 0, y: 8, scale: 0.6 }}
                animate={{ opacity: [0, 1, 0], y: -38, scale: 1.15 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
                className="absolute text-sm"
                style={{ color: pet.accent }}
              >
                ♥
              </motion.span>
            ))}
          </AnimatePresence>
        </div>

        {/* Mini white bark speech bubble */}
        <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2">
          <AnimatePresence>
            {bubble && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.85 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className="whitespace-nowrap rounded-full bg-[#F4F7FA] px-3 py-1 text-[11px] font-semibold text-[#0C0C0C] shadow-lg"
              >
                {bubble}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Clickable / Pettable 3D Dog Head */}
        <button
          type="button"
          onClick={handleClick}
          onPointerEnter={handleEnter}
          onPointerLeave={handleLeave}
          data-cursor="link"
          data-cursor-label="BOOP 🐾"
          data-cursor-accent={pet.accent}
          aria-label={`Pet or boop ${pet.name}`}
          className="relative block aspect-square w-full cursor-pointer focus:outline-none"
          style={{
            filter:
              hovered || barking
                ? `drop-shadow(0 16px 26px rgba(0,0,0,0.75)) drop-shadow(0 0 18px ${pet.accent}44)`
                : 'drop-shadow(0 14px 24px rgba(0,0,0,0.72))',
            transition: 'filter 0.25s ease',
          }}
        >
          {(['rest', 'happy', 'bark'] as const).map((pose) => (
            <img
              key={pose}
              src={`/assets/pets/${pet.id}_${pose}.png`}
              alt={`${pet.name} 3D portrait`}
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain transition-opacity duration-100"
              style={{ opacity: activePose === pose ? 1 : 0 }}
            />
          ))}
        </button>

        {/* Discreet floating name tag below each dog */}
        <div className="mt-1 flex justify-center">
          <span
            className="rounded-full border px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.2em] backdrop-blur-md transition-all duration-200 sm:text-[10px]"
            style={{
              backgroundColor: hovered
                ? `${pet.accent}22`
                : 'rgba(15, 16, 19, 0.78)',
              borderColor: hovered
                ? `${pet.accent}99`
                : 'rgba(255, 255, 255, 0.12)',
              color: hovered ? '#FFFFFF' : 'rgba(215, 226, 234, 0.78)',
            }}
          >
            {hovered ? pet.petNote : pet.name}
          </span>
        </div>
      </motion.div>
      </motion.div>
    </div>
  );
};

interface PetEasterEggProps {
  open: boolean;
  onBoopPet: (name: 'Hyu' | 'Hina') => void;
}

export const PetEasterEgg: React.FC<PetEasterEggProps> = ({
  open,
  onBoopPet,
}) => {
  return (
    <div className="pointer-events-none absolute inset-0 z-[25] overflow-hidden">
      <AnimatePresence>
        {open &&
          PETS.map((pet) => (
            <PetCharacter
              key={pet.id}
              pet={pet}
              onBoop={(p) => onBoopPet(p.name as 'Hyu' | 'Hina')}
            />
          ))}
      </AnimatePresence>
    </div>
  );
};
