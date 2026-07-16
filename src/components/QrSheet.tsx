"use client";

import QRCode from "react-qr-code";

interface QrTask {
  number: number;
  title: string;
  location_hint: string;
  code: string;
  qr_token: string;
}

// Printable sheet: one page per station. Stick each at its location.
// Scanning the QR (no sign-in) reveals the task + completion code, and
// each sheet says which team starts there (team number = station number).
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
          Scanning a station&apos;s QR shows the task <b>and</b> its
          completion code — no sign-in needed. Each sheet also says which
          team starts there: <b>team number = station number</b>, so stick
          station 1 where you want Team 1 to begin, and so on.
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
            📱 Scan with any phone camera — no sign-in needed
          </p>
          <p className="text-gray-600 mt-1">
            It shows the task and the completion code.
          </p>
          <p className="text-gray-500 text-sm mt-1">({t.location_hint})</p>
          <div className="mt-8 inline-block bg-gray-100 border-2 border-gray-800 rounded-xl px-6 py-3">
            <span className="font-black text-xl">
              🚩 TEAM {t.number} STARTS HERE
            </span>
          </div>
        </section>
      ))}
    </main>
  );
}
