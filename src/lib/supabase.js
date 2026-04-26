import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(url, key)

export const uploadPhoto = async (file, userId) => {
  const ext = file.name.split('.').pop()
  const path = `${userId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('food-photos').upload(path, file)
  if (error) throw error
  const { data } = supabase.storage.from('food-photos').getPublicUrl(path)
  return data.publicUrl
}
