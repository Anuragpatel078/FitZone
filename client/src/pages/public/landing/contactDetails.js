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
    address: formattedAddress || null,
    phone: contact?.phone || null,
    email: contact?.email || null,
    hours: null,
  }
}
