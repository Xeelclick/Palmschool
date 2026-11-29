<?php
/**
 * School Flow - Pure PHP Landing Page
 * Lightning fast, zero-framework, optimized for 1M+ visitors.
 */
session_start();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>School Flow — Smarter Schools. Brighter Futures.</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 font-sans selection:bg-emerald-600 selection:text-white">
    
    <!-- Navigation Header -->
    <header class="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-900">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div class="flex items-center gap-2.5">
                <div class="w-10 h-10 rounded-xl bg-white p-1 border border-emerald-500/30 flex items-center justify-center shadow-md">
                    <svg viewBox="0 0 200 200" class="w-full h-full object-contain" xmlns="http://www.w3.org/2000/svg">
                        <polygon points="100,25 165,55 100,85 35,55" fill="#003366" />
                        <circle cx="100" cy="98" r="16" fill="#0047AB" />
                        <circle cx="72" cy="108" r="11" fill="#22C55E" />
                        <circle cx="128" cy="108" r="11" fill="#22C55E" />
                        <path d="M55,145 Q100,125 145,145 L145,168 Q100,150 55,168 Z" fill="#0047AB" />
                        <path d="M100,150 L145,130 L160,148 L150,185 Q100,195 40,165 Z" fill="#22C55E" opacity="0.9" />
                    </svg>
                </div>
                <span class="font-extrabold text-lg text-white tracking-tight">School Flow</span>
            </div>

            <div class="flex items-center gap-3">
                <a href="login.php" class="px-4 py-2 text-xs font-bold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition">
                    Log in
                </a>
                <a href="register.php" class="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md transition">
                    Register School
                </a>
            </div>
        </div>
    </header>

    <!-- Hero Section -->
    <section class="relative pt-20 pb-28 overflow-hidden">
        <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-emerald-500/10 blur-[120px] rounded-full pointer-events-none"></div>

        <div class="max-w-5xl mx-auto px-4 text-center relative z-10 space-y-6">
            <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950 border border-emerald-800/60 text-emerald-400 text-xs font-semibold">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>Pure PHP & MySQL Architecture &bull; Ready for 1M+ Daily Visitors</span>
            </div>

            <h1 class="text-4xl sm:text-6xl font-black text-white tracking-tight leading-tight">
                Smarter Schools. <span class="text-emerald-400">Brighter Futures.</span>
            </h1>

            <p class="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
                The high-performance school management portal built for Nigerian institutions. Lightning-fast response times, zero framework overhead, and bulletproof security.
            </p>

            <div class="flex items-center justify-center gap-4 pt-4">
                <a href="register.php" class="px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-bold shadow-xl shadow-emerald-600/30 transition">
                    Get Started Free
                </a>
                <a href="login.php" class="px-8 py-4 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 rounded-2xl text-sm font-bold transition">
                    Access Portal
                </a>
            </div>
        </div>
    </section>

    <!-- Footer -->
    <footer class="border-t border-slate-900 py-8 text-center text-xs text-slate-500">
        &copy; <?php echo date('Y'); ?> School Flow Nigeria. High-Performance Pure PHP Edition.
    </footer>
</body>
</html>
