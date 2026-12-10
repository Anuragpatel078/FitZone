import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Dumbbell, Trophy, Users, Star, Shield, ChevronRight } from 'lucide-react';
import Navbar from '../../components/navbar/Navbar';
import Footer from '../../components/footer/Footer';
import { Section, SectionHeader, Container } from '../../components/common/Section';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { InstagramIcon, TwitterIcon, LinkedinIcon } from '../../components/ui/SocialIcons';

const trainers = [
  {
    name: 'Marcus Steele',
    role: 'Head Strength Coach',
    specialty: 'Powerlifting & Strength',
    experience: '15+ Years',
    certifications: ['CSCS', 'USAW L2', 'PhD Exercise Science'],
    bio: 'Former Olympic weightlifter and world-record holder. Marcus has coached 50+ national champions and 12 Olympians. His PhD research on periodization models revolutionized modern strength programming.',
    image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400&h=400&fit=crop&crop=face',
    accent: '#D0F529',
    social: { instagram: '#', twitter: '#', linkedin: '#' },
  },
  {
    name: 'Elena Rodriguez',
    role: 'Performance Director',
    specialty: 'Sports Performance',
    experience: '12+ Years',
    certifications: ['CSCS', 'EXOS XPS', 'Olympic Coach'],
    bio: 'Olympic track & field coach for 3 national teams. Elena\'s speed development system has produced 200+ sub-11s 100m sprinters. Former EXOS performance director for NFL combine prep.',
    image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop&crop=face',
    accent: '#CAEF41',
    social: { instagram: '#', twitter: '#', linkedin: '#' },
  },
  {
    name: 'David Chen',
    role: 'Movement Specialist',
    specialty: 'Mobility & Rehab',
    experience: '10+ Years',
    certifications: ['DPT', 'FRCms', 'PPSC'],
    bio: 'Doctor of Physical Therapy and Functional Range Conditioning master. David bridges the gap between rehab and performance. Published researcher on joint health in strength athletes.',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face',
    accent: '#D0F529',
    social: { instagram: '#', twitter: '#', linkedin: '#' },
  },
  {
    name: 'Sarah Mitchell',
    role: 'Group Fitness Lead',
    specialty: 'HIIT & Conditioning',
    experience: '8+ Years',
    certifications: ['ACE', 'NASM CPT', 'Precision Nutrition'],
    bio: 'Transformed group fitness for 10+ global brands. Sarah\'s metabolic conditioning protocols are used in 500+ facilities worldwide. Precision Nutrition Level 2 coach.',
    image: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop&crop=face',
    accent: '#CAEF41',
    social: { instagram: '#', twitter: '#', linkedin: '#' },
  },
  {
    name: 'James Okafor',
    role: 'Olympic Lifting Coach',
    specialty: 'Weightlifting Technique',
    experience: '11+ Years',
    certifications: ['USAW L3', 'IWF Coach', 'CSCS'],
    bio: 'International Weightlifting Federation Level 3 coach. James has developed 8 national team members and consulted for 3 national federations. Technical precision specialist.',
    image: 'https://images.unsplash.com/photo-1506794778202-1a9b5a9db9d4?w=400&h=400&fit=crop&crop=face',
    accent: '#D0F529',
    social: { instagram: '#', twitter: '#', linkedin: '#' },
  },
  {
    name: 'Priya Sharma',
    role: 'Yoga & Mobility Lead',
    specialty: 'Recovery & Flexibility',
    experience: '9+ Years',
    certifications: ['ERYT-500', 'FRC', 'Yoga Medicine'],
    bio: '500-hour E-RYT with advanced training in Yoga Medicine and FRC. Priya\'s recovery protocols are integrated into every FITZONE program. Former Cirque du Soleil movement coach.',
    image: 'https://images.unsplash.com/photo-1598550874833-b06fe8c8b0a4?w=400&h=400&fit=crop&crop=face',
    accent: '#CAEF41',
    social: { instagram: '#', twitter: '#', linkedin: '#' },
  },
];

const specialties = [
  { icon: Trophy, title: 'Strength & Power', desc: 'Powerlifting, Olympic lifting, strongman' },
  { icon: Dumbbell, title: 'Hypertrophy', desc: 'Bodybuilding, physique, muscle building' },
  { icon: Users, title: 'Sports Performance', desc: 'Speed, agility, explosive power' },
  { icon: Shield, title: 'Rehab & Mobility', desc: 'Injury prevention, movement quality' },
  { icon: Star, title: 'Conditioning', desc: 'HIIT, endurance, metabolic training' },
  { icon: Users, title: 'Group Fitness', desc: 'Spin, yoga, boxing, pilates' },
];

export default function Trainers() {
  return (
    <div className="min-h-screen bg-background text-text flex flex-col">
      <Navbar />

      <main className="flex-1">
        <section className="relative min-h-[50vh] flex items-center justify-center overflow-hidden bg-gradient-to-b from-background to-secondary-bg">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--primary)/5,_transparent_70%)]" />
          <Container className="relative z-10 text-center">
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6"
            >
              Elite <span className="text-gradient">Coaches</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-xl text-muted-text max-w-3xl mx-auto leading-relaxed"
            >
              Olympic credentials. PhD expertise. Decades of producing champions. Your goals deserve the best guidance.
            </motion.p>
          </Container>
        </section>

        <Section id="team">
          <Container>
            <SectionHeader
              title="Meet the Team"
              subtitle="Every coach is a specialist. No generalists. No compromises."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trainers.map((trainer, index) => (
                <motion.article
                  key={trainer.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-0 h-full overflow-hidden"
                >
                  <div className="relative aspect-[3/4] overflow-hidden">
                    <img
                      src={trainer.image}
                      alt={trainer.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <div className="absolute bottom-0 left-0 right-0 p-5 transform translate-y-full group-hover:translate-y-0 transition-transform duration-300 flex items-center justify-center gap-3">
                      {Object.entries(trainer.social).map(([platform, url]) => {
                        const IconMap = {
                          instagram: InstagramIcon,
                          twitter: TwitterIcon,
                          linkedin: LinkedinIcon,
                        };
                        const Icon = IconMap[platform];
                        return (
                          <a
                            key={platform}
                            href={url}
                            className="w-10 h-10 rounded-full bg-background/80 backdrop-blur-sm border border-border/50 text-muted-text hover:text-primary hover:border-primary/50 flex items-center justify-center transition-all"
                            aria-label={platform}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {Icon && <Icon className="w-5 h-5" />}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Badge variant={trainer.accent === '#D0F529' ? 'popular' : 'default'} className="text-xs">
                        {trainer.specialty}
                      </Badge>
                    </div>
                    <h3 className="text-lg font-semibold text-text">{trainer.name}</h3>
                    <p className="text-sm text-primary font-medium">{trainer.role}</p>
                    <p className="text-xs text-muted-text">{trainer.experience} • {trainer.certifications.join(' • ')}</p>
                    <p className="text-sm text-muted-text line-clamp-3 mt-2">{trainer.bio}</p>
                  </div>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="specialties" variant="narrow" className="bg-secondary-bg/50">
          <Container size="narrow">
            <SectionHeader
              title="Coaching Specialties"
              subtitle="Specialized expertise for every goal. Match with the right coach for you."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {specialties.map((specialty, index) => (
                <motion.article
                  key={specialty.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-6 text-center"
                >
                  <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <specialty.icon className="w-7 h-7 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-text mb-2">{specialty.title}</h3>
                  <p className="text-sm text-muted-text">{specialty.desc}</p>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="cta" className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-secondary/5" aria-hidden="true" />
          <Container className="relative text-center max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="text-4xl md:text-5xl font-bold mb-6">
                Ready for <span className="text-gradient">Expert Guidance?</span>
              </h2>
              <p className="text-lg text-muted-text mb-10 max-w-2xl mx-auto leading-relaxed">
                Book a complimentary movement assessment with our team. Discover your potential with a personalized roadmap.
              </p>
              <Button size="lg" asChild>
                <Link to="/contact">BOOK ASSESSMENT</Link>
              </Button>
            </motion.div>
          </Container>
        </Section>
      </main>

      <Footer />
    </div>
  );
}