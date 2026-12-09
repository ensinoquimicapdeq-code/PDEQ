import type { Attachment, ClassroomApi } from './types'

export const MAX_FILE_BYTES = 20 * 1024 * 1024

/** Envia os arquivos um a um. Se algum falhar, apaga os que já subiram e repassa o erro. */
export async function uploadAll(api: ClassroomApi, classId: string, files: File[], forDelivery = false): Promise<Attachment[]> {
  for (const f of files) {
    if (f.size > MAX_FILE_BYTES) throw new Error(`"${f.name}" passa de 20 MB.`)
  }
  const done: Attachment[] = []
  try {
    for (const f of files) done.push(await api.uploadFile(classId, f, forDelivery))
  } catch (err) {
    await api.removeFiles(done.map((d) => d.path))
    throw err
  }
  return done
}
