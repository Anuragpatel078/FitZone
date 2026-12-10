import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Dumbbell, Mail, MapPin, Phone } from 'lucide-react';
import { FacebookIcon, InstagramIcon, TwitterIcon, YoutubeIcon } from '../ui/SocialIcons';
import { cn } from '../../utils/cn';

const footerLinks = {
  company: [
    { label: 'About Us', href: '/about' },
    { label: 'Facilities', href: '/facilities' },
    { label: 'Trainers', href: '/trainers' },
    { label: 'Careers', href: '#' },
    { label: 'Blog', href: '#' },
  ],
  support: [
    { label: 'Contact', href: '/contact' },
    { label: 'FAQs', href: '#' },
    { label: 'Privacy Policy', href: '#' },
    { label: 'Terms of Service', href: '#' },
    { label: 'Accessibility', href: '#' },
  ],
  membership: [
    { label: 'Plans & Pricing', href: '/membership' },
    { label: 'Member Portal', href: '/login' },
    { label: 'Corporate Plans', href: '#' },
    { label: 'Gift Cards', href: '#' },
    { label: 'Cancellation Policy', href: '#' },
  ],
};

const socialLinks = [
  { icon: FacebookIcon, href: '#', label: 'Facebook' },
  { icon: InstagramIcon, href: '#', label: 'Instagram' },
  { icon: TwitterIcon, href: '#', label: 'Twitter' },
  { icon: YoutubeIcon, href: '#', label: 'YouTube' },
];

const contactInfo = [
  { icon: MapPin, text: '123 Fitness Avenue, Health City, HC 12345' },
  { icon: Phone, text: '+1 (555) 123-4567' },
  { icon: Mail, text: 'hello@fitzone.com' },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-secondary-bg border-t border-border/50" role="contentinfo">
      <div className="container">
        <div className="py-16 lg:py-24 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-8 lg:gap-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="col-span-2 lg:col-span-2"
          >
            <Link to="/" className="flex items-center gap-2 text-xl font-bold text-text mb-6" aria-label="FitZone Home">
              <Dumbbell className="w-8 h-8 text-primary" aria-hidden="true" />
              <span>FITZONE</span>
            </Link>
            <p className="text-muted-text text-base mb-6 max-w-xs leading-relaxed">
              Premium fitness experience with cutting-edge facilities, expert trainers, and a community that pushes you to forge your limits.
            </p>
            <div className="flex items-center gap-4">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  className="flex items-center justify-center w-10 h-10 rounded-full bg-card border border-border/50 text-muted-text hover:text-primary hover:border-primary/50 hover:shadow-glow transition-all duration-300"
                  aria-label={social.label}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <social.icon className="w-5 h-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </motion.div>

          {Object.entries(footerLinks).map(([category, links], index) => (
            <motion.nav
              key={category}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.6, ease: 'easeOut', delay: index * 0.1 }}
              aria-label={category.charAt(0).toUpperCase() + category.slice(1)}
            >
              <h3 className="font-semibold text-text mb-4">{category.charAt(0).toUpperCase() + category.slice(1)}</h3>
              <ul className="space-y-3" role="list">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.href}
                      className="text-muted-text hover:text-primary transition-colors text-sm"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.nav>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.4 }}
          className="pt-8 border-t border-border/50"
        >
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <p className="text-muted-text text-sm">
              © {currentYear} FITZONE. All rights reserved. FORGE YOUR LIMITS.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-muted-text">
              {contactInfo.map((contact, index) => (
                <div key={index} className="flex items-center gap-2">
                  <contact.icon className="w-4 h-4 text-primary" aria-hidden="true" />
                  <span>{contact.text}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </footer>
  );
}