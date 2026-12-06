// Module produit à la construction par vite.config.ts : résumé des templates
// présents dans public/bibliotheque/templates.
declare module 'virtual:liste-templates' {
  import type { ResumeTemplate } from './template'
  const liste: ResumeTemplate[]
  export default liste
}
