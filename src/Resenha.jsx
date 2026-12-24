export const CATEGORIAS_RESENHA = [
  'Fofoca de Natal',
  'Verdade ou mentira?',
  'Prêmio "Sem Noção"',
  'Só quem estava lá entende',
  'Puxando a orelha',
]

export default function Resenha({ para, categoria, grande = false, children }) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-[2rem] border-2 border-amber-400/80 bg-gradient-to-br from-[#1b1628] via-[#2b173d] to-[#120e1c] text-white shadow-[0_30px_90px_-15px_rgba(0,0,0,0.8)] ${
        grande ? 'max-w-5xl p-4 sm:p-5' : 'max-w-xl p-3'
      }`}
    >
      {/* Brilho neon suave */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-3/4 -translate-x-1/2 rounded-full bg-amber-400/15 blur-3xl"
      />

      <div
        className={`relative flex flex-col items-center rounded-[1.5rem] border border-fuchsia-400/40 text-center ${
          grande ? 'px-6 py-5 sm:px-12 sm:py-6' : 'px-5 py-6'
        }`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-black uppercase tracking-widest text-[#1b1628] shadow">
            🔥 Plantão da Resenha
          </span>
          {categoria && (
            <span className="rounded-full border border-fuchsia-400/60 bg-fuchsia-500/20 px-3 py-1 text-xs font-bold text-fuchsia-200">
              {categoria}
            </span>
          )}
        </div>

        <h2
          className={`font-titulo leading-tight text-amber-300 drop-shadow ${
            grande ? 'text-4xl sm:text-6xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          Para {para || '…'}
        </h2>

        <div className="my-3.5 flex w-full max-w-md items-center gap-3">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-400/60" />
          <span className="text-sm">😂</span>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-400/60" />
        </div>

        <div className="w-full px-1 sm:px-4">{children}</div>

        <div className="my-3.5 flex w-full max-w-xs items-center gap-3">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-fuchsia-400/60" />
          <span className="text-xs text-amber-300">✦</span>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent via-fuchsia-400/60" />
        </div>

        <p
          className={`font-semibold tracking-wide text-amber-100/90 ${
            grande ? 'text-lg sm:text-2xl' : 'text-base sm:text-lg'
          }`}
        >
          <span className="mr-1.5 text-sm font-normal uppercase tracking-widest text-fuchsia-300/80">
            De:
          </span>
          Anônimo (Modo Resenha)
        </p>
      </div>
    </div>
  )
}