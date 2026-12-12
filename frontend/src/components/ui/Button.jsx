export default function Button({
    children,
    href,
    primary = false,
}) {
    const Element = href ? "a" : "span";
    return (
        <Element
            href={href}
            className={`
                pixel
                inline-flex
                min-h-11
                max-w-full
                items-center
                justify-center
                px-4
                py-3
                sm:px-10
                sm:py-4
                uppercase
                tracking-wider
                text-[10px]
                sm:text-sm
                border-2
                transition-colors
                duration-200
                focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-300

                ${
                    primary
                        ? "bg-orange-600 text-black border-orange-600 hover:bg-orange-500"
                        : "border-orange-600/50 text-orange-300"
                }
            `}
        >
            {children}
        </Element>
    );
}
