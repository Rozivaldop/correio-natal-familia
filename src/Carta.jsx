export const MODELOS = {
  classico: {
    nome: 'Clássico',
    css: 'bg-[#8c1d18] text-[#fff8ee] border-[#d4af37] outline-none',
  },
  verde: {
    nome: 'Pinheiro',
    css: 'bg-[#0f3d2e] text-[#fff8ee] border-[#d4af37] outline-none',
  },
  neve: {
    nome: 'Neve',
    css: 'bg-[#f7f2e7] text-[#2c1e16] border-[#b8860b] outline-none',
  },
  dourado: {
    nome: 'Dourado',
    css: 'bg-[#3d2c12] text-[#fff8ee] border-[#f5d97e] outline-none',
  },
}

export default function Carta({
  para,
  de,
  modelo = 'classico',
  grande = false,
  children,
}) {
  const estilos = {
    classico: {
      fundo:
        'bg-gradient-to-br from-[#8c1d18] via-[#a3221c] to-[#6b1410] text-[#fff8ee]',
      bordaExterna: 'border-[#d4af37]/70',
      bordaInterna: 'border-[#f5d97e]/40',
      titulo: 'text-[#ffe699]',
      detalhe: 'text-[#f5d97e]/90',
      seloBg: 'bg-gradient-to-br from-[#f5d97e] via-[#d4af37] to-[#9a7215] text-[#4a100d]',
      divisor: 'via-[#f5d97e]/60',
    },
    verde: {
      fundo:
        'bg-gradient-to-br from-[#0f3d2e] via-[#154f3b] to-[#0a291e] text-[#fff8ee]',
      bordaExterna: 'border-[#d4af37]/70',
      bordaInterna: 'border-[#f5d97e]/40',
      titulo: 'text-[#ffe699]',
      detalhe: 'text-[#f5d97e]/90',
      seloBg: 'bg-gradient-to-br from-[#f5d97e] via-[#d4af37] to-[#9a7215] text-[#0a291e]',
      divisor: 'via-[#f5d97e]/60',
    },
    neve: {
      fundo:
        'bg-gradient-to-br from-[#fdfbf7] via-[#f7f2e7] to-[#ede4d1] text-[#2c1e16]',
      bordaExterna: 'border-[#b8860b]/50',
      bordaInterna: 'border-[#8c1d18]/25',
      titulo: 'text-[#8c1d18]',
      detalhe: 'text-[#7a5c12]',
      seloBg: 'bg-gradient-to-br from-[#a3221c] to-[#6b1410] text-[#ffe699]',
      divisor: 'via-[#b8860b]/50',
    },
    dourado: {
      fundo:
        'bg-gradient-to-br from-[#2b1f0e] via-[#3d2c12] to-[#1f1609] text-[#fff8ee]',
      bordaExterna: 'border-[#f5d97e]/70',
      bordaInterna: 'border-[#d4af37]/40',
      titulo: 'text-[#ffe699]',
      detalhe: 'text-[#f5d97e]',
      seloBg: 'bg-gradient-to-br from-[#f5d97e] via-[#d4af37] to-[#9a7215] text-[#2b1f0e]',
      divisor: 'via-[#f5d97e]/70',
    },
  }

  const tema = estilos[modelo] || estilos.classico
  const remetenteFinal =
    !de || de.trim().toLowerCase() === 'admirador secreto'
      ? 'Com carinho (Anônimo)'
      : de

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[2rem] border-2 shadow-[0_30px_90px_-15px_rgba(0,0,0,0.75)] ${tema.fundo} ${tema.bordaExterna} ${
        grande ? 'max-w-5xl p-4 sm:p-5' : 'max-w-xl p-3'
      }`}
    >
      {/* Brilho suave no topo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-3/4 -translate-x-1/2 rounded-full bg-white/10 blur-3xl"
      />

      {/* Moldura interna elegante */}
      <div
        className={`relative flex flex-col items-center rounded-[1.5rem] border text-center ${tema.bordaInterna} ${
          grande ? 'px-6 py-5 sm:px-12 sm:py-6' : 'px-5 py-6'
        }`}
      >
        {/* Cantoneiras douradas discretas */}
        <span aria-hidden className={`absolute left-4 top-3 text-lg opacity-60 ${tema.detalhe}`}>✦</span>
        <span aria-hidden className={`absolute right-4 top-3 text-lg opacity-60 ${tema.detalhe}`}>✦</span>
        <span aria-hidden className={`absolute bottom-3 left-4 text-lg opacity-60 ${tema.detalhe}`}>✦</span>
        <span aria-hidden className={`absolute bottom-3 right-4 text-lg opacity-60 ${tema.detalhe}`}>✦</span>

        {/* Selo de Natal no topo */}
        <div
          className={`mb-4 flex items-center justify-center rounded-full shadow-lg ring-4 ring-white/15 ${tema.seloBg} ${
            grande ? 'h-16 w-16 text-3xl' : 'h-12 w-12 text-2xl'
          }`}
        >
          🎄
        </div>

        {/* Destinatário */}
        <p
          className={`text-xs font-semibold uppercase tracking-[0.28em] opacity-80 ${tema.detalhe}`}
        >
          Correio Especial de Natal
        </p>
        <h2
          className={`mt-1 font-titulo leading-tight drop-shadow ${tema.titulo} ${
            grande ? 'text-4xl sm:text-6xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          Para {para}
        </h2>

        {/* Linha divisória dourada */}
        <div className="my-3.5 flex w-full max-w-md items-center gap-3">
          <span className={`h-px flex-1 bg-gradient-to-r from-transparent ${tema.divisor}`} />
          <span className={`text-sm ${tema.detalhe}`}>❄</span>
          <span className={`h-px flex-1 bg-gradient-to-l from-transparent ${tema.divisor}`} />
        </div>

        {/* Mensagem */}
        <div className="w-full px-1 sm:px-4">{children}</div>

        {/* Linha divisória dourada */}
        <div className="my-3.5 flex w-full max-w-xs items-center gap-3">
          <span className={`h-px flex-1 bg-gradient-to-r from-transparent ${tema.divisor}`} />
          <span className={`text-xs ${tema.detalhe}`}>★</span>
          <span className={`h-px flex-1 bg-gradient-to-l from-transparent ${tema.divisor}`} />
        </div>

        {/* Assinatura familiar */}
        <p
          className={`font-semibold tracking-wide opacity-95 ${
            grande ? 'text-lg sm:text-2xl' : 'text-base sm:text-lg'
          }`}
        >
          <span className={`mr-1.5 text-sm font-normal uppercase tracking-widest opacity-75 ${tema.detalhe}`}>
            De:
          </span>
          {remetenteFinal}
        </p>
      </div>
    </div>
  )
}