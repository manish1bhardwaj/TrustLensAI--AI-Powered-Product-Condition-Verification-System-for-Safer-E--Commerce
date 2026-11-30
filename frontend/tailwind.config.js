/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                primary: {
                    50: '#ecfeff',
                    100: '#cffafe',
                    200: '#a5f3fc',
                    300: '#67e8f9',
                    400: '#22d3ee',
                    500: '#06b6d4',
                    600: '#0891b2',
                    700: '#0e7490',
                    800: '#155e75',
                    900: '#164e63',
                    950: '#083344',
                },
                accent: {
                    violet: '#8b5cf6',
                    fuchsia: '#d946ef',
                    rose: '#f43f5e',
                    amber: '#f59e0b',
                    emerald: '#10b981',
                    cyan: '#06b6d4',
                },
                dark: {
                    50: '#f8fafc',
                    100: '#f1f5f9',
                    200: '#e2e8f0',
                    300: '#cbd5e1',
                    400: '#94a3b8',
                    500: '#64748b',
                    600: '#475569',
                    700: '#334155',
                    800: '#1e293b',
                    900: '#0f172a',
                    950: '#030712',
                }
            },
            fontFamily: {
                sans: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
                heading: ['"Space Grotesk"', 'sans-serif'],
                mono: ['"JetBrains Mono"', 'monospace'],
            },
            animation: {
                'fade-in': 'fadeIn 0.4s ease-out',
                'slide-up': 'slideUp 0.4s ease-out',
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'float-slow': 'floatSlow 4s ease-in-out infinite',
                'scan-laser': 'scanLaser 2.8s cubic-bezier(0.4, 0, 0.2, 1) infinite',
                'glow-pulse': 'glowPulse 2s ease-in-out infinite alternate',
            },
            keyframes: {
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
                slideUp: {
                    '0%': { opacity: '0', transform: 'translateY(16px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                floatSlow: {
                    '0%, 100%': { transform: 'translateY(0px)' },
                    '50%': { transform: 'translateY(-8px)' },
                },
                scanLaser: {
                    '0%': { top: '0%', opacity: '0' },
                    '15%': { opacity: '1' },
                    '85%': { opacity: '1' },
                    '100%': { top: '100%', opacity: '0' },
                },
                glowPulse: {
                    '0%': { filter: 'drop-shadow(0 0 10px rgba(6, 182, 212, 0.4))' },
                    '100%': { filter: 'drop-shadow(0 0 25px rgba(217, 70, 239, 0.7))' },
                },
            },
            boxShadow: {
                'cyber': '0 0 25px -5px rgba(6, 182, 212, 0.3)',
                'neon-violet': '0 0 25px -5px rgba(139, 92, 246, 0.35)',
                'neon-emerald': '0 0 25px -5px rgba(16, 185, 129, 0.35)',
            }
        },
    },
    plugins: [],
}
