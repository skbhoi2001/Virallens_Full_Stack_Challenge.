import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
  if (command === 'build' && !env.VITE_API_URL) {
    throw new Error(
      'VITE_API_URL is not set. Set it to your API URL (e.g. https://your-api.onrender.com) ' +
        'in Vercel -> Settings -> Environment Variables, then redeploy.'
    );
  }
  return {
    plugins: [react()],
    server: { port: 5173 },
  };
});
