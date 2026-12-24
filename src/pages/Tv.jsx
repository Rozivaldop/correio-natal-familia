import { useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Maximize2, Volume2 } from 'lucide-react'
import { supabase, useAoVivo, buscarParticipantes, nomeDe } from '../supabaseClient'
import Carta from '../Carta'
import Resenha from '../Resenha'

// Senha exclusiva da TV (diferente da sua senha de admin)
const SENHA_TV = '1234'

const buscarEstadoTv = () => supabase.from('tv_estado').select('*').eq('id', 1)
const buscarCartasTv = () =>
  supabase
    .from('cartas')
    .select('id, destinatario_id, remetente, mensagem, modelo, tipo, categoria, exibida, aprovada, criado_em, participantes(nome, apelido)')
    .order('criado_em')

function sininho(ctx) {
  if (!ctx) return
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  ;[0, 0.22, 0.44].forEach((atraso, i) => {
    ;[1, 2.76].forEach((parcial) => {
      const osc = ctx.createOscillator()
      const vol = ctx.createGain()
      const t = ctx.currentTime + atraso
      osc.frequency.value = [1318, 1568, 2093][i] * parcial
      vol.gain.setValueAtTime(0.0001, t)
      vol.gain.exponentialRampToValueAtTime(0.18 / parcial, t + 0.01)
      vol.gain.exponentialRampToValueAtTime(0.0001, t + 1.2)
      osc.connect(vol).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 1.3)
    })
  })
}

function Neve() {
  const flocos = useMemo(
    () =>
      Array.from({ length: 45 }, () => ({
        left: `${Math.random() * 100}%`,
        fontSize: 8 + Math.random() * 16,
        opacity: 0.2 + Math.random() * 0.5,
        animationDuration: `${8 + Math.random() * 12}s`,
        animationDelay: `-${Math.random() * 20}s`,
      })),
    []
  )
  return (
    <div aria-hidden className="pointer-events-none">
      {flocos.map((s, i) => (
        <span key={i} className="floco" style={s}>
          ❄
        </span>
      ))}
    </div>
  )
}

function Confetes() {
  const pecas = useMemo(() => {
    const cores = ['#facc15', '#dc2626', '#16a34a', '#ffffff', '#f59e0b']
    return Array.from({ length: 50 }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      backgroundColor: cores[i % cores.length],
      width: `${6 + Math.random() * 8}px`,
      height: `${10 + Math.random() * 12}px`,
      animationDuration: `${2.2 + Math.random() * 2.5}s`,
      animationDelay: `${Math.random() * 0.4}s`,
      transform: `rotate(${Math.random() * 360}deg)`,
    }))
  }, [])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <style>{`
        @keyframes confete-cair {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0.2; }
        }
      `}</style>
      {pecas.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-sm"
          style={{
            left: p.left,
            backgroundColor: p.backgroundColor,
            width: p.width,
            height: p.height,
            animation: `confete-cair ${p.animationDuration} linear ${p.animationDelay} forwards`,
          }}
        />
      ))}
    </div>
  )
}

export default function Tv() {
  const [liberado, setLiberado] = useState(
    () => sessionStorage.getItem('correio_tv_ok') === '1'
  )
  const [pin, setPin] = useState('')
  const [erroPin, setErroPin] = useState('')

  function entrar(e) {
    e.preventDefault()
    if (pin === SENHA_TV) {
      sessionStorage.setItem('correio_tv_ok', '1')
      setLiberado(true)
    } else {
      setErroPin('Senha incorreta.')
    }
  }

  if (!liberado) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
        <Neve />
        <form
          onSubmit={entrar}
          className="relative z-10 w-full max-w-xs space-y-4 rounded-3xl border border-ouro/30 bg-black/30 p-7 text-center shadow-2xl backdrop-blur"
        >
          <p className="text-4xl">📺</p>
          <h1 className="font-titulo text-3xl text-ouro">Modo TV</h1>
          <p className="text-xs text-neve/75">Digite a senha de exibição para conectar ao painel.</p>
          <input
            type="password"
            autoFocus
            className="campo text-center text-lg tracking-widest"
            placeholder="Senha"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
          {erroPin && <p className="text-xs font-bold text-red-400">{erroPin}</p>}
          <button className="botao w-full justify-center bg-baga text-neve">Conectar TV</button>
        </form>
      </main>
    )
  }

  return <TelaTv />
}

function TelaTv() {
  const estados = useAoVivo('tv_estado', buscarEstadoTv) || []
  const participantes = useAoVivo('participantes', buscarParticipantes) || []
  const cartas = useAoVivo('cartas', buscarCartasTv) || []

  const estado = estados[0] || {
    tela: 'espera',
    carta_id: null,
    aba: 'carta',
    musica_ligada: false,
    volume: 0.25,
    sininho_tick: 0,
  }

  const audioCtx = useRef(null)
  const musicaAudio = useRef(null)
  const [audioAtivado, setAudioAtivado] = useState(false)
  const ultimoTick = useRef(estado.sininho_tick)

  function ativarAudioTv() {
    if (!audioCtx.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      audioCtx.current = new AudioCtx()
    }
    if (audioCtx.current.state === 'suspended') {
      audioCtx.current.resume().catch(() => {})
    }
    setAudioAtivado(true)
    if (estado.musica_ligada && musicaAudio.current) {
      musicaAudio.current.play().catch(() => {})
    }
  }

  // Música controlada pelo tablet (volume constante, sem abaixar na carta)
  useEffect(() => {
    if (!musicaAudio.current) {
      musicaAudio.current = new Audio('/natal.mp3')
      musicaAudio.current.loop = true
    }
    musicaAudio.current.volume = Number(estado.volume ?? 0.25)

    if (estado.musica_ligada) {
      musicaAudio.current.play().catch(() => {})
    } else {
      musicaAudio.current.pause()
    }
    return () => {
      musicaAudio.current?.pause()
    }
  }, [estado.musica_ligada, estado.volume])

  // Sininho APENAS quando você clicar no botão manual no tablet
  useEffect(() => {
    if (estado.sininho_tick && estado.sininho_tick !== ultimoTick.current) {
      ultimoTick.current = estado.sininho_tick
      if (audioCtx.current) sininho(audioCtx.current)
    }
  }, [estado.sininho_tick])

  function entrarTelaCheia() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
  }

  const botoesDiscretos = (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 opacity-20 transition hover:opacity-100">
      {!audioAtivado && (
        <button onClick={ativarAudioTv} className="botao bg-black/50 px-3 py-1.5 text-xs text-neve backdrop-blur">
          <Volume2 size={15} /> Liberar áudio
        </button>
      )}
      <button onClick={entrarTelaCheia} className="botao bg-black/50 p-2 text-neve backdrop-blur" title="Tela cheia">
        <Maximize2 size={16} />
      </button>
    </div>
  )

  // --- TELA: QR CODE ---
  if (estado.tela === 'qr') {
    return (
      <main className="relative flex h-screen flex-col items-center justify-center overflow-hidden p-[3vh]">
        <Neve />
        <div className="relative z-10 grid w-full max-w-7xl grid-cols-1 items-center gap-[5vw] md:grid-cols-[auto_1fr]">
          <div className="mx-auto rounded-3xl border-[1.5vh] border-baga bg-white p-[3vh] shadow-2xl">
            <QRCodeSVG
              value={`${window.location.origin}/enviar`}
              size={512}
              marginSize={1}
              style={{ width: '56vh', height: '56vh', maxWidth: '75vw', maxHeight: '75vw' }}
            />
          </div>
          <div className="space-y-[2.5vh] text-center md:text-left">
            <h1 className="font-titulo text-[8vh] leading-none text-ouro md:text-[10vh]">
              Correio Elegante de Natal
            </h1>
            <p className="text-[3vh] md:text-[3.5vh]">
              Aponte a câmera do celular, coloque seu nome e mande sua cartinha ou resenha.
            </p>
            <p className="text-[5vh] font-extrabold md:text-[6vh]">
              {cartas.length} {cartas.length === 1 ? 'mensagem enviada!' : 'mensagens enviadas!'}
            </p>
            <ul className="flex max-h-[24vh] flex-wrap justify-center gap-2 overflow-hidden text-[2.4vh] md:justify-start">
              {participantes.map((p) => (
                <li key={p.id} className="rounded-full bg-white/10 px-4 py-1">
                  {nomeDe(p)}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {botoesDiscretos}
      </main>
    )
  }

  // --- TELA: PÓDIO / RANKING ---
  if (estado.tela === 'ranking') {
    const ehResenha = estado.aba === 'resenha'
    const filtradas = cartas.filter((c) => (ehResenha ? c.tipo === 'resenha' : c.tipo !== 'resenha'))
    const contagem = {}
    for (const c of filtradas) {
      contagem[c.destinatario_id] = (contagem[c.destinatario_id] || 0) + 1
    }
    const ranking = participantes
      .map((p) => ({ ...p, total: contagem[p.id] || 0 }))
      .sort((a, b) => b.total - a.total)
    const top3 = ranking.slice(0, 3)
    const resto = ranking.slice(3).filter((p) => p.total > 0)
    const medalhas = ['🥇', '🥈', '🥉']

    return (
      <main className="relative flex h-screen flex-col items-center justify-center overflow-hidden p-6">
        <Neve />
        <Confetes />
        <div className="relative z-10 w-full max-w-4xl space-y-6 text-center">
          <h1 className="font-titulo text-5xl text-ouro md:text-7xl">
            {ehResenha ? 'Alvo da Resenha da Noite!' : 'Mais Querido(a) da Noite!'}
          </h1>
          <p className="text-lg text-neve/80">
            Total de {filtradas.length} {ehResenha ? 'resenhas enviadas' : 'cartinhas trocadas'}
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {top3.map((p, idx) => (
              <div
                key={p.id}
                className={`rounded-3xl p-6 shadow-2xl ${
                  idx === 0
                    ? 'scale-105 border-4 border-ouro bg-ouro/20 backdrop-blur'
                    : 'border border-white/20 bg-white/10 backdrop-blur'
                }`}
              >
                <div className="text-5xl">{medalhas[idx]}</div>
                <p className="mt-2 truncate text-2xl font-extrabold text-neve">{nomeDe(p)}</p>
                <p className="mt-1 text-xl font-bold text-ouro">
                  {p.total} {p.total === 1 ? 'item' : 'itens'}
                </p>
              </div>
            ))}
          </div>
          {resto.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {resto.map((p, i) => (
                <span key={p.id} className="rounded-full bg-white/10 px-4 py-1.5 text-sm">
                  #{i + 4} <b>{nomeDe(p)}</b> · {p.total}
                </span>
              ))}
            </div>
          )}
        </div>
        {botoesDiscretos}
      </main>
    )
  }

  // --- TELA: CARTA OU RESENHA (COM ENVELOPE 3D E CARTINHA SAINDO DE DENTRO) ---
  if (estado.tela === 'carta' && estado.carta_id) {
    const cartaAtual = cartas.find((c) => String(c.id) === String(estado.carta_id))
    if (cartaAtual) {
      const ehResenhaAtual = cartaAtual.tipo === 'resenha'
      const chaveAnim = `${cartaAtual.id}-${estado.atualizado_em || ''}`
      const len = cartaAtual.mensagem.length
      const tamanho =
        len > 450 ? 'text-[2.4vh]' : len > 250 ? 'text-[3vh]' : len > 140 ? 'text-[3.8vh]' : 'text-[5.5vh]'

      return (
        <main className="relative flex h-screen items-center justify-center overflow-hidden px-4 py-[4vh]">
          <Neve />
          <Confetes key={`conf-${chaveAnim}`} />
          <div key={chaveAnim} className="env-cena">
            {/* ENVELOPE 3D ANIMADO */}
            <div
              aria-hidden
              className="env-caixa"
            >
              {/* Parte de trás do envelope (fica atrás da carta) */}
              <div
                className={`env-fundo border-2 border-ouro/60 shadow-2xl ${
                  ehResenhaAtual ? 'bg-purple-950' : 'bg-red-950'
                }`}
              />
              {/* Aba superior que abre para cima */}
              <div
                className={`env-aba rounded-t-2xl ${
                  ehResenhaAtual ? 'bg-amber-500' : 'bg-red-600'
                }`}
              />
              {/* Bolso frontal em V (fica na frente da carta enquanto ela sai) */}
              <div
                className={`env-frente border-b-2 border-l-2 border-r-2 border-ouro/60 ${
                  ehResenhaAtual ? 'bg-purple-900' : 'bg-red-800'
                }`}
              />
              {/* Selo dourado no centro */}
              <div className="env-selo flex h-14 w-14 items-center justify-center rounded-full border-2 border-yellow-200 bg-ouro text-2xl shadow-lg">
                {ehResenhaAtual ? '🔥' : '🎄'}
              </div>
            </div>

            {/* CARTÃO SAINDO DE DENTRO DO ENVELOPE */}
            <div className="carta-revelar-tv flex w-full justify-center">
              {ehResenhaAtual ? (
                <Resenha grande para={nomeDe(cartaAtual.participantes)} categoria={cartaAtual.categoria}>
                  <p className={`max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words leading-snug ${tamanho}`}>
                    {cartaAtual.mensagem}
                  </p>
                </Resenha>
              ) : (
                <Carta
                  grande
                  modelo={cartaAtual.modelo}
                  para={nomeDe(cartaAtual.participantes)}
                  de={cartaAtual.remetente || 'Com carinho (Anônimo)'}
                >
                  <p className={`max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words leading-snug ${tamanho}`}>
                    {cartaAtual.mensagem}
                  </p>
                </Carta>
              )}
            </div>
          </div>
          {botoesDiscretos}
        </main>
      )
    }
  }

  // --- TELA: ESPERA / INTERVALO ---
  return (
    <main className="relative flex h-screen flex-col items-center justify-center overflow-hidden p-6 text-center">
      <Neve />
      <div className="relative z-10 space-y-5">
        <p className="text-7xl">🎄</p>
        <h1 className="font-titulo text-6xl text-ouro md:text-8xl">Feliz Natal, Família!</h1>
        <p className="text-2xl text-neve/85">Já já teremos mais cartinhas e resenhas…</p>
        <p className="text-sm uppercase tracking-[0.25em] text-ouro/80">
          {cartas.length} {cartas.length === 1 ? 'mensagem recebida' : 'mensagens recebidas'}
        </p>
      </div>
      {botoesDiscretos}
    </main>
  )
}