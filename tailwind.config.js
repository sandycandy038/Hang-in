/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        hangin: {
          bg: '#0a0a0c',       // أسود ناعم خلفي
          card: '#16161e',     // رمادي البطاقات
          border: '#2a2a35',   // حدود رمادية راقية
          light: '#e2e2e8',    // أبيض ناعم للنصوص
          silver: '#8a8a9e',   // رمادي فضي مستوحى من الراكون
          accent: '#ffffff',   // إضاءة بيضاء احترافية
        }
      }
    },
  },
  plugins: [],
}