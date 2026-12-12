export default function Footer() {
    return (
        <footer className="border-t border-orange-600 py-4">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 pl-6 pr-20 2xl:pr-6">

                <div className="font-mono text-sm uppercase tracking-widest text-orange-500">
                    @ Pratul Kumar 
                </div>

                <nav className="flex flex-wrap gap-4 font-mono text-sm tracking-wider text-gray-300 sm:gap-8">

                    <a
                        href="https://github.com/Pratul74"
                        className="transition-colors hover:text-orange-500"
                    >
                        [GITHUB]
                    </a>

                    <a
                        href="https://www.linkedin.com/in/pratul74/"
                        className="transition-colors hover:text-orange-500"
                    >
                        [LINKEDIN]
                    </a>

                </nav>

            </div>
        </footer>
    );
}
