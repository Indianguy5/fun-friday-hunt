"use client";

import QRCode from "react-qr-code";

interface QrTask {
  number: number;
  title: string;
  location_hint: string;
  code: string;
  qr_token: string;
}

// Printable sheet: one page per station. Cut out and stick each at its
// location. The small code line is for YOU/volunteers - fold it back or
// keep it separate so players must actually do the task to get it.
export default function QrSheet({
  tasks,
  siteUrl,
}: {
  tasks: QrTask[];
  siteUrl: string;
}) {
  return (
    <main className="max-w-3xl mx-auto p-6">
      <div className="no-print mb-6 space-y-2">
        <h1 className="text-2xl font-black">🖨️ Station QR codes</h1>
        <p className="text-slate-400 text-sm">
          Print this page (Cmd/Ctrl+P). Each station prints on its own page.
          The <b>secret code</b> at the bottom of each sheet is what players
          type after doing the task — cut it off and give it to the station
          volunteer, or hide it so players earn it.
        </p>
        <button
          onClick={() => window.print()}
          className="bg-violet-500 hover:bg-violet-400 text-white font-bold px-5 py-2 rounded-xl text-sm"
        >
          Print
        </button>
      </div>

      {tasks.map((t) => (
        <section
          key={t.number}
          className="bg-white text-black rounded-2xl p-8 mb-6 text-center break-after-page print:rounded-none print:mb-0 print:min-h-screen print:flex print:flex-col print:justify-center"
        >
          <div className="text-sm uppercase tracking-widest text-gray-500">
            Fun Friday Treasure Hunt
          </div>
          <h2 className="text-4xl font-black my-2">Station {t.number}</h2>
          <p className="text-gray-600 mb-6">{t.title}</p>
          <div className="flex justify-center">
            <QRCode value={`${siteUrl}/scan/${t.qr_token}`} size={260} />
          </div>
          <p className="mt-6 text-lg font-semibold">
            📱 Scan with your phone camera to reveal your task
          </p>
          <p className="text-gray-500 text-sm mt-1">({t.location_hint})</p>
          <div className="mt-10 border-t-2 border-dashed border-gray-300 pt-4 text-sm text-gray-500">
            ✂️ Volunteer strip — completion code:{" "}
            <span className="font-mono font-bold text-black text-lg">{t.code}</span>
          </div>
        </section>
      ))}
    </main>
  );
}
