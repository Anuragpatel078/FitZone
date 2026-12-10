import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Dumbbell, Trophy, Users, Target, Heart, Zap } from 'lucide-react';
import Navbar from '../../components/navbar/Navbar';
import Footer from '../../components/footer/Footer';
import { Section, SectionHeader, Container } from '../../components/common/Section';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

const values = [
  { icon: Trophy, title: 'Excellence', description: 'We pursue mastery in everything we do. From equipment selection to coaching methodology, mediocrity has no place here.' },
  { icon: Users, title: 'Community', description: 'Strong alone, unstoppable together. Our members push each other beyond perceived limits every single day.' },
  { icon: Target, title: 'Precision', description: 'Every program, every cue, every progression is intentional. Random training produces random results.' },
  { icon: Heart, title: 'Integrity', description: 'We do what is right, not what is easy. No shortcuts, no false promises, no compromise on quality.' },
  { icon: Zap, title: 'Innovation', description: 'We evolve with the science. The latest research, technology, and methodology keep our members ahead.' },
  { icon: Dumbbell, title: 'Resilience', description: 'The path is not linear. We teach you to embrace the struggle, because that is where growth lives.' },
];

const team = [
  { name: 'Marcus Steele', role: 'Founder & CEO', bio: 'Former Olympic weightlifter, PhD Exercise Physiology. 20 years coaching elite athletes.', image: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400&h=400&fit=crop&crop=face' },
  { name: 'Elena Rodriguez', role: 'Co-Founder & COO', bio: 'Olympic track coach, CSCS. Built performance programs for 3 national teams.', image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop&crop=face' },
  { name: 'David Chen', role: 'Director of Movement', bio: 'DPT, FRCms. Pioneer in mobility systems for strength athletes. Published researcher.', image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face' },
  { name: 'Sarah Mitchell', role: 'Head of Experience', bio: 'ACE, Precision Nutrition. Transformed boutique fitness operations for 10+ brands globally.', image: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop&crop=face' },
];

export default function About() {
  return (
    <div className="min-h-screen bg-background text-text flex flex-col">
      <Navbar />

      <main className="flex-1">
        <section className="relative min-h-[60vh] flex items-center justify-center overflow-hidden bg-gradient-to-b from-background to-secondary-bg">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--primary)/5,_transparent_70%)]" />
          <Container className="relative z-10 text-center">
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6"
            >
              About <span className="text-gradient">FITZONE</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-xl text-muted-text max-w-3xl mx-auto leading-relaxed"
            >
              More than a gym. A movement dedicated to human potential. Founded by champions, built for everyone.
            </motion.p>
          </Container>
        </section>

        <Section id="mission">
          <Container>
            <SectionHeader
              title="Our Mission"
              subtitle="Why we exist and where we are going."
            />
            <div className="grid md:grid-cols-2 gap-12 lg:gap-16 items-center">
              <div className="space-y-6">
                <h3 className="text-3xl md:text-4xl font-bold">
                  Forge <span className="text-gradient">Human Potential</span>
                </h3>
                <p className="text-lg text-muted-text leading-relaxed">
                  FITZONE was born from a simple observation: the gap between what science knows and what gyms deliver is massive. We exist to close that gap.
                </p>
                <p className="text-muted-text leading-relaxed">
                  Every piece of equipment, every program, every coach is selected for one reason: does it produce better results? If the answer is no, it does not belong here.
                </p>
                <p className="text-muted-text leading-relaxed">
                  Our mission is to make elite-level training accessible to anyone willing to do the work. No matter your starting point, your goals deserve the best methodology, the best environment, and the best community.
                </p>
              </div>
              <div className="aspect-video rounded-2xl overflow-hidden bg-card border border-border/50">
                <img
                  src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=800&h=450&fit=crop"
                  alt="FITZONE training floor with members working out"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </Container>
        </Section>

        <Section id="values" variant="narrow">
          <Container size="narrow">
            <SectionHeader
              title="Our Values"
              subtitle="The principles that guide every decision we make."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {values.map((value, index) => (
                <motion.article
                  key={value.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-6 h-full"
                >
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    <value.icon className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-semibold text-text mb-2">{value.title}</h3>
                  <p className="text-muted-text leading-relaxed">{value.description}</p>
                </motion.article>
              ))}
            </div>
          </Container>
        </Section>

        <Section id="team" className="bg-secondary-bg/50">
          <Container>
            <SectionHeader
              title="Leadership Team"
              subtitle="Olympic experience. PhD expertise. Real-world results."
            />
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {team.map((member, index) => (
                <motion.article
                  key={member.name}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="card-hover p-0 h-full text-center"
                >
                  <div className="aspect-square relative overflow-hidden">
                    <img
                      src={member.image}
                      alt={member.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <h3 className="text-lg font-semibold text-text">{member.name}</h3>
                    <p className="text-sm text-primary font-medium">{member.role}</p>
                    <p className="text-sm text-muted-text">{member.bio}</p>
                  </div>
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
                Experience the <span className="text-gradient">Difference</span>
              </h2>
              <p className="text-lg text-muted-text mb-10 max-w-2xl mx-auto leading-relaxed">
                Words only go so far. Book a tour, meet the team, feel the energy. Your transformation starts with a single step.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button size="lg" asChild>
                  <Link to="/contact">SCHEDULE YOUR TOUR</Link>
                </Button>
                <Button variant="secondary" size="lg" asChild>
                  <Link to="/membership">VIEW MEMBERSHIPS</Link>
                </Button>
              </div>
            </motion.div>
          </Container>
        </Section>
      </main>

      <Footer />
    </div>
  );
}