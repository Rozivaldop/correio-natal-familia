import { useEffect, useRef, useState } from 'react'
import { Search, Send, CheckCircle2, UserCheck, Flame, Mail, ImagePlus, X } from 'lucide-react'
import { supabase, useAoVivo, buscarParticipantes, nomeDe } from '../supabaseClient'
import { enviarFotoParaSupabase } from '../uploadFoto'
import Carta, { MODELOS } from '../Carta'
import Resenha, { CATEGORIAS_RESENHA } from '../Resenha'

const CHAVE_MEU_NOME = 'correio_natal_meu_nome'
const CHAVE_MEU_ID = 'correio_natal_meu_id'
const EMOJIS_REACAO = ['😂', '🔥', '❤️', '👏', '😱']

const normalizar = (t) =>
  (t || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

export default function Enviar() {
  const participantes = useAoVivo('participantes', buscarParticipantes)

  const [meuNome, setMeuNome] = useState(() => localStorage.getItem(CHAVE_MEU_NOME) || '')
  const [meuId, setMeuId] = useState(() => localStorage.getItem(CHAVE_MEU_ID) || '')
  const [nomeInput, setNomeInput] = useState('')
  const [entrando, setEntrando] = useState(false)
  const [erroCheckin, setErroCheckin] = useState('')

  const [tipo, setTipo] = useState('carta')
  const [categoria, setCategoria] = useState(CATEGORIAS_RESENHA[0])

  const [busca, setBusca] = useState('')
  const [paraId, setParaId] = useState(null)
  const [modelo, setModelo] = useState('classico')
  const [mensagem, setMensagem] = useState('')
  const [anonimo, setAnonimo] = useState(false)
  const [remetente, setRemetente] = useState('')

  // Estado da foto da galeria
  const [fotoArquivo, setFotoArquivo] = useState(null)
  const [fotoPreview, setFotoPreview] = useState(null)

  const [etapa, setEtapa] = useState('form') // form | confirmar | enviando | sucesso
  const [erro, setErro] = useState('')

  // Canal rápido para enviar reações ao vivo para a TV
  const canalReacao = useRef(null)
  useEffect(() => {
    const canal = supabase.channel('tv-controle-rapido').subscribe()
    canalReacao.current = canal
    return () => {
      supabase.removeChannel(canal)
    }
  }, [])

  // Limpa URL de preview ao desmontar
  useEffect(() => {
    return () => {
      if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    }
  }, [fotoPreview])

  function mandarReacao(emoji) {
    canalReacao.current?.send({
      type: 'broadcast',
      event: 'reacao',
      payload: { emoji },
    })
  }

  function selecionarFoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setErro('Escolha um arquivo de imagem válido (JPG, PNG, etc.).')
      return
    }
    setErro('')
    if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    setFotoArquivo(file)
    setFotoPreview(URL.createObjectURL(file))
    e.target.value = ''
  }

  function removerFoto() {
    if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    setFotoArquivo(null)
    setFotoPreview(null)
  }

  const ehResenha = tipo === 'resenha'
  const destino = participantes?.find((p) => p.id === paraId)
  const assinatura = ehResenha
    ? 'Anônimo (Modo Resenha)'
    : anonimo
    ? 'Com carinho (Anônimo)'
    : remetente.trim() || meuNome
  const pronto = destino && mensagem.trim() && (ehResenha || assinatura)

  const lista = (participantes || []).filter(
    (p) =>
      String(p.id) !== String(meuId) &&
      normalizar(nomeDe(p)).includes(normalizar(busca))
  )

  async function fazerCheckin(e) {
    e.preventDefault()
    setErroCheckin('')
    const limpo = nomeInput.trim()
    if (!limpo) return

    setEntrando(true)
    const existente = (participantes || []).find(
      (p) => normalizar(p.nome) === normalizar(limpo)
    )

    if (existente) {
      localStorage.setItem(CHAVE_MEU_NOME, existente.nome)
      localStorage.setItem(CHAVE_MEU_ID, String(existente.id))
      setMeuNome(existente.nome)
      setMeuId(String(existente.id))
      setRemetente(existente.nome)
      setEntrando(false)
      return
    }

    const { data, error } = await supabase
      .from('participantes')
      .insert({ nome: limpo, apelido: null })
      .select()
      .single()

    setEntrando(false)
    if (error || !data) {
      setErroCheckin('Não foi possível entrar agora. Confira a internet e tente de novo.')
      return
    }

    localStorage.setItem(CHAVE_MEU_NOME, data.nome)
    localStorage.setItem(CHAVE_MEU_ID, String(data.id))
    setMeuNome(data.nome)
    setMeuId(String(data.id))
    setRemetente(data.nome)
  }

  function trocarPessoa() {
    localStorage.removeItem(CHAVE_MEU_NOME)
    localStorage.removeItem(CHAVE_MEU_ID)
    setMeuNome('')
    setMeuId('')
    setNomeInput('')
    setParaId(null)
  }

  async function enviar() {
    setEtapa('enviando')
    setErro('')

    let foto_url = null
    if (fotoArquivo) {
      try {
        foto_url = await enviarFotoParaSupabase(fotoArquivo)
      } catch (err) {
        setErro(err?.message || 'Não foi possível enviar a foto agora. Tente novamente.')
        setEtapa('form')
        return
      }
    }

    const { error } = await supabase.from('cartas').insert({
      destinatario_id: paraId,
      remetente: ehResenha || anonimo ? null : (remetente.trim() || meuNome),
      mensagem: mensagem.trim(),
      modelo: ehResenha ? 'resenha' : modelo,
      tipo,
      categoria: ehResenha ? categoria : null,
      autor_real: meuNome || null,
      foto_url,
    })

    if (error) {
      setErro('Não foi possível enviar agora. Confira a internet e tente de novo.')
      setEtapa('form')
      return
    }

    removerFoto()
    setEtapa('sucesso')
  }

  function outra() {
    setBusca('')
    setParaId(null)
    setModelo('classico')
    setMensagem('')
    setAnonimo(false)
    setRemetente(meuNome)
    removerFoto()
    setEtapa('form')
    window.scrollTo(0, 0)
  }

  const seletorFoto = (
    <div className="space-y-2 pt-2">
      {fotoPreview ? (
        <div className="relative mx-auto w-fit overflow-hidden rounded-2xl border-2 border-ouro bg-black/25 p-1.5 shadow-xl">
          <img
            src={fotoPreview}
            alt="Prévia da foto"
            className="max-h-56 max-w-full rounded-xl object-cover"
          />
          <button
            type="button"
            onClick={removerFoto}
            title="Remover foto"
            aria-label="Remover foto"
            className="absolute right-2.5 top-2.5 rounded-full bg-red-600 p-1.5 text-white shadow-lg transition hover:bg-red-700"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ouro/60 bg-white/10 px-4 py-3 text-sm font-bold text-neve transition hover:bg-white/20">
          <ImagePlus size={18} className="text-ouro" />
          Adicionar foto da galeria (opcional)
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={selecionarFoto}
          />
        </label>
      )}
    </div>
  )

  const barraReacoes = (
    <div className="fixed bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-ouro/40 bg-black/75 px-3 py-1.5 shadow-2xl backdrop-blur">
      <span className="hidden text-[10px] font-bold uppercase tracking-wider text-ouro/80 sm:inline">
        TV:
      </span>
      {EMOJIS_REACAO.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => mandarReacao(emoji)}
          className="text-2xl transition active:scale-125"
          aria-label={`Reagir com ${emoji}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  )

  if (!meuNome) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <form
          onSubmit={fazerCheckin}
          className="w-full max-w-sm space-y-5 rounded-3xl border border-ouro/30 bg-black/30 p-7 text-center shadow-2xl backdrop-blur"
        >
          <p className="text-5xl">🎄</p>
          <div className="space-y-1">
            <h1 className="font-titulo text-4xl text-ouro">Correio de Natal</h1>
            <p className="text-sm text-neve/80">
              Digite seu nome para entrar na lista da família e começar a mandar mensagens.
            </p>
          </div>
          <input
            className="campo text-center text-lg"
            placeholder="Seu nome (ex: João, Tia Ana)"
            maxLength={40}
            required
            value={nomeInput}
            onChange={(e) => setNomeInput(e.target.value)}
          />
          {erroCheckin && (
            <p role="alert" className="rounded-xl bg-baga/80 p-2 text-sm">
              {erroCheckin}
            </p>
          )}
          <button
            disabled={entrando}
            className="botao w-full justify-center bg-ouro text-lg font-extrabold text-noite"
          >
            <UserCheck size={20} /> {entrando ? 'Entrando…' : 'Entrar no Correio'}
          </button>
        </form>
      </main>
    )
  }

  if (etapa === 'sucesso') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 pb-24 text-center">
        <CheckCircle2 size={90} className="text-ouro" />
        <h1 className="font-titulo text-4xl">
          {ehResenha ? 'Resenha enviada!' : 'Cartinha enviada!'}
        </h1>
        <button onClick={outra} className="botao w-full max-w-sm justify-center bg-baga text-xl">
          Enviar outra mensagem
        </button>
        {barraReacoes}
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-md space-y-5 p-4 pb-24">
      <div className="space-y-1 text-center">
        <h1 className="font-titulo text-4xl text-ouro">Correio Elegante</h1>
        <p className="text-xs text-neve/75">
          Olá, <b className="text-ouro">{meuNome}</b>!{' '}
          <button
            type="button"
            onClick={trocarPessoa}
            className="ml-1 underline opacity-80 hover:opacity-100"
          >
            Trocar nome
          </button>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/25 p-1.5">
        <button
          type="button"
          onClick={() => setTipo('carta')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
            tipo === 'carta' ? 'bg-baga text-neve shadow' : 'text-neve/70 hover:text-neve'
          }`}
        >
          <Mail size={16} /> Cartinha
        </button>
        <button
          type="button"
          onClick={() => setTipo('resenha')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
            tipo === 'resenha' ? 'bg-amber-400 text-[#1b1628] shadow' : 'text-neve/70 hover:text-neve'
          }`}
        >
          <Flame size={16} /> Resenha
        </button>
      </div>

      <section className="space-y-2">
        <h2 className="font-bold">Para quem é?</h2>
        <label className="relative block">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500"
          />
          <input
            className="campo"
            style={{ paddingLeft: '2.75rem' }}
            placeholder="Buscar nome ou apelido"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </label>
        <div className="max-h-48 overflow-y-auto rounded-xl bg-white/10 p-1">
          {lista.map((p) => (
            <button
              key={p.id}
              onClick={() => setParaId(p.id)}
              aria-pressed={p.id === paraId}
              className={`block w-full rounded-lg px-4 py-3 text-left ${
                p.id === paraId ? 'bg-ouro font-bold text-noite' : ''
              }`}
            >
              {nomeDe(p)}
            </button>
          ))}
          {!lista.length && (
            <p className="p-3 text-sm">
              {participantes
                ? 'Nenhum outro nome encontrado ainda. Peça para a família ler o QR Code!'
                : 'Carregando nomes…'}
            </p>
          )}
        </div>
      </section>

      {ehResenha ? (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-center gap-2">
            {CATEGORIAS_RESENHA.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoria(cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  categoria === cat
                    ? 'bg-amber-400 text-[#1b1628]'
                    : 'bg-white/10 text-neve/80 hover:bg-white/20'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <Resenha para={destino?.nome} categoria={categoria}>
            <textarea
              rows={5}
              maxLength={1000}
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              aria-label="Mensagem"
              placeholder="Mande aquela zoeira leve de família…"
              className="w-full resize-none rounded-xl bg-white/90 p-3 text-center text-lg text-stone-900"
            />
            <p className="text-right text-xs text-white/70">{mensagem.length}/1000</p>
          </Resenha>

          {seletorFoto}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(MODELOS).map(([id, m]) => (
              <button
                key={id}
                onClick={() => setModelo(id)}
                aria-pressed={id === modelo}
                className={`botao flex-col text-sm ${m.css.split(' outline')[0]} !border-4 ${
                  id === modelo ? 'ring-4 ring-ouro' : 'opacity-70'
                }`}
              >
                {m.nome}
              </button>
            ))}
          </div>

          <Carta modelo={modelo} para={destino?.nome} de={assinatura || '…'}>
            <textarea
              rows={5}
              maxLength={1000}
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              aria-label="Mensagem"
              placeholder="Escreva sua mensagem aqui"
              className="w-full resize-none rounded-xl bg-white/80 p-3 text-center text-lg text-stone-900"
            />
            <p className="text-right text-xs">{mensagem.length}/1000</p>
          </Carta>

          {seletorFoto}

          <label className="flex items-center justify-between rounded-xl bg-white/10 p-4 font-bold">
            Enviar como anônimo
            <input
              type="checkbox"
              role="switch"
              checked={anonimo}
              onChange={(e) => setAnonimo(e.target.checked)}
              className="peer sr-only"
            />
            <span className="relative h-8 w-14 rounded-full bg-stone-500 after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-white after:transition peer-checked:bg-baga peer-checked:after:translate-x-6 peer-focus-visible:ring-4 peer-focus-visible:ring-ouro" />
          </label>
          {!anonimo && (
            <input
              className="campo"
              maxLength={40}
              placeholder="Seu nome"
              value={remetente}
              onChange={(e) => setRemetente(e.target.value)}
            />
          )}
        </>
      )}

      {erro && (
        <p role="alert" className="rounded-xl bg-baga p-3">
          {erro}
        </p>
      )}
      <button
        disabled={!pronto}
        onClick={() => setEtapa('confirmar')}
        className={`botao w-full justify-center text-xl font-extrabold ${
          ehResenha ? 'bg-amber-400 text-[#1b1628]' : 'bg-ouro text-noite'
        }`}
      >
        <Send /> {ehResenha ? 'Enviar resenha' : 'Enviar cartinha'}
      </button>

      {(etapa === 'confirmar' || etapa === 'enviando') && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-10 flex items-center justify-center bg-black/70 p-6"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-neve p-6 text-center text-noite">
            <p className="text-xl">
              Enviar {ehResenha ? 'resenha' : 'cartinha'} para <b>{destino?.nome || '?'}</b>?
            </p>
            {fotoPreview && (
              <p className="text-xs font-bold text-emerald-700">📸 Com foto anexada</p>
            )}
            <button
              disabled={!destino || etapa === 'enviando'}
              onClick={enviar}
              className="botao w-full justify-center bg-baga text-neve"
            >
              {etapa === 'enviando' ? 'Enviando…' : 'Sim, enviar'}
            </button>
            <button
              disabled={etapa === 'enviando'}
              onClick={() => setEtapa('form')}
              className="botao w-full justify-center bg-stone-200"
            >
              Voltar e revisar
            </button>
          </div>
        </div>
      )}

      {barraReacoes}
    </main>
  )
}