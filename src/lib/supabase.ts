import { createClient } from '@supabase/supabase-js'

// La clave publishable es pública; la URL y la clave pueden sobreescribirse
// por entorno para despliegues de staging sin tocar el código.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://kjhrxdnwuwdmktdwuhdi.supabase.co'
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_0nvqhjvJiytEFeif99jVsg_eiqOtXh9'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)
