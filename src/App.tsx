import React from 'react';
import { HeroSection } from './components/HeroSection';

export const App: React.FC = () => {
  return (
    <main className="h-[100dvh] w-full overflow-hidden bg-[#0C0C0C] text-[#D7E2EA]">
      <HeroSection />
    </main>
  );
};

export default App;
