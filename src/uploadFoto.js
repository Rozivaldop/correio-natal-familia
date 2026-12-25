import { supabase } from './supabaseClient'

function comprimirImagem(arquivo, maxLargura = 1200, qualidade = 0.82) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    leitor.onload = (e) => {
      const img = new Image()
      img.onerror = () => reject(new Error('Formato de imagem inválido.'))
      img.onload = () => {
        let { width, height } = img
        if (width > maxLargura) {
          height = Math.round((height * maxLargura) / width)
          width = maxLargura
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        canvas.toBlob(
          (blob) => {
            if (!blob) reject(new Error('Erro ao comprimir a foto.'))
            else resolve(blob)
          },
          'image/jpeg',
          qualidade
        )
      }
      img.src = e.target.result
    }
    leitor.readAsDataURL(arquivo)
  })
}

export async function enviarFotoParaSupabase(arquivo) {
  if (!arquivo) return null
  if (!arquivo.type.startsWith('image/')) {
    throw new Error('Escolha um arquivo de imagem (JPG, PNG, etc.).')
  }

  const blob = await comprimirImagem(arquivo)
  const nomeArquivo = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`

  const { error } = await supabase.storage
    .from('fotos-cartas')
    .upload(nomeArquivo, blob, {
      contentType: 'image/jpeg',
      cacheControl: '3600',
    })

  if (error) throw new Error(`Erro ao enviar foto: ${error.message}`)

  const { data } = supabase.storage.from('fotos-cartas').getPublicUrl(nomeArquivo)
  return data.publicUrl
}