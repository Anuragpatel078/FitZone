const toSafeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  profileImage: user.profileImage,
  isActive: user.isActive,
  emailVerified: user.emailVerified,
  isEmailVerified: user.isEmailVerified ?? user.emailVerified ?? false,
});

export default toSafeUser;
