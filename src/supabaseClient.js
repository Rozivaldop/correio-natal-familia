import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

// Busca os dados e busca de novo a cada mudança (ou reconexão).
// "consulta" deve ser uma função declarada fora do componente.
export function useAoVivo(tabela, consulta) {
  const [dados, setDados] = useState(null)
  useEffect(() => {
    let ativo = true
    let pedido = 0
    const carregar = async () => {
      const n = ++pedido
      const { data, error } = await consulta()
      if (error) console.error(error)
      else if (ativo && n === pedido) setDados(data)
    }
    carregar()
    const canal = supabase
      .channel(`${tabela}-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: tabela }, carregar)
      .subscribe((status) => status === 'SUBSCRIBED' && carregar())
    return () => {
      ativo = false
      supabase.removeChannel(canal)
    }
  }, [tabela, consulta])
  return dados
}

export const buscarParticipantes = () =>
  supabase.from('participantes').select('*').order('nome')

export const nomeDe = (p) => (p ? p.nome + (p.apelido ? ` (${p.apelido})` : '') : '')
