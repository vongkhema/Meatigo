// Small two-language helper (English / Khmer). t('English text') returns the Khmer version when
// Khmer is selected. Anything without a Khmer entry stays in English, so nothing breaks.
// NOTE: the Khmer below is a first draft. Have a native speaker check it before launch.
export type Lang = 'en' | 'km'

const km: Record<string, string> = {
  Home: 'ទំព័រដើម',
  Shop: 'ទិញទំនិញ',
  Membership: 'សមាជិកភាព',
  Promotions: 'ការបញ្ចុះតម្លៃ',
  Farmers: 'កសិករ',
  'Contact Us': 'ទាក់ទងយើង',
  'Eat fresh.': 'បរិភោគអាហារស្រស់។',
  'Support local.': 'គាំទ្រផលិតផលក្នុងស្រុក។',
  'Buy traceable meat and seafood directly from Cambodian farmers, fishermen and trusted local suppliers.':
    'ទិញសាច់ និងអាហារសមុទ្រដែលអាចតាមដានប្រភពបាន ដោយផ្ទាល់ពីកសិករ អ្នកនេសាទ និងអ្នកផ្គត់ផ្គង់ក្នុងស្រុកកម្ពុជា។',
  'Shop Now': 'ទិញឥឡូវនេះ',
  'Become a Seller': 'ក្លាយជាអ្នកលក់',
  'Add to Cart': 'ដាក់ក្នុងកន្ត្រក',
  'Proceed to Checkout': 'បន្តទៅការទូទាត់',
  'Quick Links': 'តំណភ្ជាប់រហ័ស',
  Payment: 'ការទូទាត់',
  'Delivery Information': 'ព័ត៌មានដឹកជញ្ជូន',
  'Refund Policy': 'គោលការណ៍សងប្រាក់វិញ',
  'We accept ABA Pay (KHQR).': 'យើងទទួលការទូទាត់តាម ABA Pay (KHQR)។',
  'Fresh from the farm. Straight to your door. Cambodia’s traceable marketplace for local meat and seafood.':
    'ស្រស់ពីកសិដ្ឋាន ដឹកដល់ផ្ទះអ្នក។ ទីផ្សារសាច់ និងអាហារសមុទ្រក្នុងស្រុកកម្ពុជាដែលអាចតាមដានប្រភពបាន។',
  'Built for Cambodia’s local food economy.': 'បង្កើតឡើងសម្រាប់សេដ្ឋកិច្ចអាហារក្នុងស្រុកកម្ពុជា។',
  Filters: 'តម្រង',
  Monthly: 'ប្រចាំខែ',
  Annual: 'ប្រចាំឆ្នាំ',
  'Login to Your Account': 'ចូលទៅក្នុងគណនីរបស់អ្នក',
  'Create Your Account': 'បង្កើតគណនីរបស់អ្នក',
  'Full name': 'ឈ្មោះពេញ',
  'Phone number': 'លេខទូរស័ព្ទ',
  'Phone number or email': 'លេខទូរស័ព្ទ ឬអ៊ីមែល',
  Password: 'ពាក្យសម្ងាត់',
  'Forgot Password?': 'ភ្លេចពាក្យសម្ងាត់?',
  'Remember me': 'ចងចាំខ្ញុំ',
  Login: 'ចូល',
  Register: 'ចុះឈ្មោះ',
  Continue: 'បន្ត',
  'Create account': 'បង្កើតគណនី',
  'Back to shop': 'ត្រឡប់ទៅហាង',
  "Don't have an account?": 'មិនទាន់មានគណនី?',
  'Already have an account?': 'មានគណនីរួចហើយ?',
  'Cancel membership': 'បោះបង់សមាជិកភាព',
  'Welcome Back': 'សូមស្វាគមន៍ការត្រឡប់មកវិញ',
}

let lang: Lang = 'en'
try {
  if (typeof localStorage !== 'undefined' && localStorage.getItem('meatigo-lang') === 'km') lang = 'km'
} catch {
  /* private mode: stay in English */
}

export const getLang = (): Lang => lang

export function setLang(next: Lang) {
  lang = next
  try {
    localStorage.setItem('meatigo-lang', next)
  } catch {
    /* the choice just is not remembered */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next
}

export const t = (text: string): string => (lang === 'km' ? (km[text] ?? text) : text)
