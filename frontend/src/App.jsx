import { useLayoutEffect } from "react";
import { MessageSquareText } from "lucide-react";
import Navbar from "./components/layout/Navbar";
import Hero from "./components/sections/Hero";
import Footer from "./components/layout/Footer";
import Background from "./components/effects/Background";
import CRT from "./components/effects/CRT";
import Skills3D from "./components/sections/Skill3D";
import About from "./components/sections/About";
import ProjectsDeck from "./components/sections/ProjectsDeck";
import SignalContact from "./components/sections/SignalContact";

export default function App() {
  useLayoutEffect(() => {
    const destination = document.getElementById(window.location.hash.slice(1));
    if (destination?.matches("section[id]")) {
      destination.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, []);

  return (
    <>
      <Background />
      <CRT />

      <div className="min-h-screen border-2 border-orange-600 text-white">
        <Navbar />
        <a
          href="https://warmline.pratulkumar.online/c/1aFjv9YYNvbipP3r8uBdDg"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open Warmline chatbot (opens in a new tab)"
          title="Open Warmline chatbot"
          className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex size-12 items-center justify-center rounded-lg border border-orange-500 bg-[#211009] text-orange-300 shadow-nv-panel motion-safe:transition-colors hover:bg-orange-500 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-300"
        >
          <MessageSquareText className="size-6" aria-hidden="true" />
        </a>

        <section id="home" tabIndex={-1} className="min-h-screen scroll-mt-[90px]">
          <Hero />
        </section>

        <section id="about" tabIndex={-1} className="min-h-screen scroll-mt-[90px]">
          <About />
        </section>

        <section id="skills" tabIndex={-1} className="min-h-screen scroll-mt-[90px]">
          <Skills3D />
        </section>

        <section id="projects" tabIndex={-1} className="min-h-screen scroll-mt-[90px]">
          <ProjectsDeck />
        </section>

        <section id="contact" tabIndex={-1} className="min-h-screen scroll-mt-[90px]">
          <SignalContact />
        </section>
        <Footer />
      </div>
    </>
  );
}
