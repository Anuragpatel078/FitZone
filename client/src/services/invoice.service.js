import apiClient from './apiClient.js'
import {
  buildInvoiceApiPath,
  mapInvoiceResponse,
} from './invoiceApiContract.js'

export const createInvoiceService = ({ client = apiClient } = {}) => ({
  async getInvoice(invoiceNumber, { signal } = {}) {
    const response = await client.get(buildInvoiceApiPath(invoiceNumber), {
      signal,
    })

    return mapInvoiceResponse(response)
  },
})

const invoiceService = createInvoiceService()

export const getInvoice = (invoiceNumber, options) =>
  invoiceService.getInvoice(invoiceNumber, options)
