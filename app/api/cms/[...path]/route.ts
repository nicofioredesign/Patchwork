import { cms } from '../../../../cms.config.ts'
import { createCmsApi } from '../../../../cms/server/api.ts'
export const { GET, POST } = createCmsApi(cms)
