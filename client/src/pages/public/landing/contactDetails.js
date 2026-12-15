export const resolvePublicGymDetails = (contact, fallback) => {
  const address = contact?.address
  const formattedAddress = address
    ? [
      address.line1,
      address.line2,
      address.city,
      address.state,
      address.postalCode,
      address.country,
    ]
      .filter(Boolean)
      .join(', ')
    : ''

  return {
    ...fallback,
    ...(formattedAddress ? { address: formattedAddress } : {}),
    ...(contact?.phone ? { phone: contact.phone } : {}),
    ...(contact?.email ? { email: contact.email } : {}),
  }
}
