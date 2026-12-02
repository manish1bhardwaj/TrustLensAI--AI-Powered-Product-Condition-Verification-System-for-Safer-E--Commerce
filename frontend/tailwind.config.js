/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                // "Lens" teal: the one accent colour. Status colours (emerald/amber/rose) stay separate.
                brand: {
                    50: '#f0fdfa',
                    100: '#ccfbf1',
                    200: '#99f6e4',
                    300: '#5eead4',
                    400: '#2dd4bf',
                    500: '#14b8a6',
                    600: '#0d9488',
                    700: '#0f766e',
                    800: '#115e59',
                    900: '#134e4a',
                    950: '#042f2e',
                },
                // Dark surfaces, from page background (950) up to raised panels.
                ink: {
                    950: '#07090c',
                    900: '#0c0f14',
                    850: '#10141a',
                    800: '#151a21',
                    700: '#1f2630',
                },
            },
            fontFamily: {
                // System fonts: zero network requests, no layout shift.
                sans: ['ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI Variable Text"', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
                mono: ['ui-monospace', 'SFMono-Regular', '"Cascadia Code"', '"JetBrains Mono"', 'Menlo', 'Consolas', 'monospace'],
            },
            keyframes: {
                'fade-up': {
                    from: { opacity: '0', transform: 'translateY(8px)' },
                    to: { opacity: '1', transform: 'translateY(0)' },
                },
                'scan-line': {
                    '0%': { transform: 'translateY(-100%)' },
                    '100%': { transform: 'translateY(400%)' },
                },
                blink: {
                    '0%, 100%': { opacity: '0.2' },
                    '50%': { opacity: '1' },
                },
            },
            animation: {
                'fade-up': 'fade-up 0.45s ease-out both',
                'scan-line': 'scan-line 2.4s ease-in-out infinite',
                blink: 'blink 1.2s ease-in-out infinite',
            },
        },
    },
    plugins: [],
}
