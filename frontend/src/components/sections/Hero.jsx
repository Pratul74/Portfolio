import Button from "../ui/Button";

const HIGHLIGHTS = [
    "100K+ Requests/Min Gateway",
    "60% Faster AI Responses",
    "30% Lower P99 Latency",
]

export default function Hero() {
    return (
        <div className="hero-entry flex min-h-[calc(100vh-80px)] items-center justify-center px-4 pb-8 pt-24 sm:px-6 lg:py-12">

            <div className="w-full max-w-4xl text-center">

                <h1 className="pixel text-[clamp(1.25rem,7vw,3.75rem)] leading-relaxed">
                    Hi,
                    <br />
                    I'm Pratul.
                </h1>

                <p className="mx-auto mt-6 max-w-3xl text-lg text-gray-300 sm:mt-10 sm:text-2xl">
                    Python Backend Engineer building scalable APIs,
                    distributed systems and AI powered SaaS products.
                </p>

                <p className="mt-4 text-base text-orange-500 sm:mt-6 sm:text-xl">
                    If you hire me, consider your work done.
                </p>

                <div className="hero-actions mt-6 flex flex-wrap justify-center gap-3 sm:mt-10 sm:gap-5">
                    <Button>Résumé unavailable</Button>
                    <Button href="#contact" primary>Contact</Button>
                </div>

                <ul className="mt-6 flex flex-wrap justify-center gap-3 sm:mt-10">
                    {HIGHLIGHTS.map((item) => (
                        <li
                            key={item}
                            className="border border-orange-500/30 bg-[#120605]/85 px-3 py-2 tiny-pixel text-xs text-orange-500 lg:bg-orange-500/5"
                        >
                        {item}
                        </li>
                    ))}
                </ul>

            </div>

        </div>
    );
}
