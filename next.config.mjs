/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Dados ficam no LocalStorage do navegador. A única rota de API é
  // /api/analise, que só existe para guardar a chave de IA no servidor; sem
  // chave ela responde 503 e o app segue com o motor heurístico local.
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
