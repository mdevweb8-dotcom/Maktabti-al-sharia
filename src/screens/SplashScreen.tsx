import React from 'react';

export const SplashScreen: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBF9F4] px-6 text-center dark:bg-[#0A1310]">
      <div className="flex flex-col items-center gap-6">
        <div className="overflow-hidden rounded-3xl border border-[#C59B3B]/35 bg-white p-2 shadow-sm dark:bg-[#111E19]">
          <img
            src="/src/assets/images/library_emblem_1797224318036.jpg"
            alt="شعار المكتبة الإسلامية"
            referrerPolicy="no-referrer"
            className="h-28 w-28 rounded-2xl object-cover"
          />
        </div>
        <div>
          <h1 className="font-classical text-3xl font-bold tracking-tight text-[#0E4D3A] dark:text-[#D8B25C]">
            المكتبة الإسلامية الذكية
          </h1>
          <p className="mt-2 text-sm text-[#546760] dark:text-[#9CB0A8]">
            اكتشاف الكتب الشرعية وفهرستها وتصنيفها محلياً دون إنترنت
          </p>
        </div>
        <div className="h-1 w-32 overflow-hidden rounded-full bg-[#E6E0D3] dark:bg-[#1B2D26]">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-[#0E4D3A] dark:bg-[#D8B25C]" />
        </div>
      </div>
    </div>
  );
};
