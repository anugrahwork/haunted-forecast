// tailwind.config.js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        void: '#0D0B14',
        crypt: '#161224',
        blood: '#8B0000',
        ember: '#FF1E27',
        spectral: '#00FFCC',
        eerie: '#7B2CBF',
        bone: '#E0E0E0',
        tomb: '#A0A0B0',
      },
      fontFamily: {
        display: ['Creepster', 'cursive'],
        body: ['Inter Variable', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
