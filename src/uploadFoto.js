import { supabase } from './supabaseClient'

async function comprimirImagem(arquivo, maxLado = 1280, qualidade = 0.8) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo)
    const img = new Image()

    img.onload = () => {
      try {
        let { width, height } = img
        if (width > maxLado || height > maxLado) {
          if (width > height) {
            height = Math.round((height * maxLado) / width)
            width = maxLado
          } else {
            width = Math.round((width * maxLado) / height)
            height = maxLado
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          URL.revokeObjectURL(url)
          reject(new Error('Contexto 2D indisponível.'))
          return
        }

        ctx.drawImage(img, 0, 0, width, height)

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url)
            if (blob) {
              resolve(blob)
            } else {
              reject(new Error('Falha ao gerar imagem comprimida.'))
            }
          },
          'image/jpeg',
          qualidade
        )
      } catch (err) {
        URL.revokeObjectURL(url)
        reject(err)
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Não foi possível decodificar a imagem.'))
    }

    img.src = url
  })
}

export async function enviarFotoParaSupabase(arquivo) {
  if (!arquivo) return null

  let payload = arquivo
  let extensao = (arquivo.name?.split('.').pop() || 'jpg').toLowerCase()
  let contentType = arquivo.type || 'image/jpeg'

  // Tenta comprimir; se o celular der erro ao ler/comprimir, envia o arquivo original
  try {
    const comprimida = await comprimirImagem(arquivo)
    payload = comprimida
    extensao = 'jpg'
    contentType = 'image/jpeg'
  } catch (err) {
    console.warn('Compressão falhou no dispositivo, enviando arquivo original:', err)
  }

  const nomeArquivo = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${extensao}`

  const { error } = await supabase.storage
    .from('fotos') // <-- mantenha o mesmo nome do seu bucket no Supabase
    .upload(nomeArquivo, payload, {
      contentType,
      upsert: false,
    })

  if (error) {
    throw new Error(`Erro no upload: ${error.message}`)
  }

  const { data } = supabase.storage.from('fotos').getPublicUrl(nomeArquivo)
  return data.publicUrl
}