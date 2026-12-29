import { defineCms } from './cms/runtime/define.ts'
import { allPlugins } from './cms/plugins/index.ts'
import { blocks } from './blocks/index.ts'

export const cms = defineCms({ blocks, plugins: allPlugins })
