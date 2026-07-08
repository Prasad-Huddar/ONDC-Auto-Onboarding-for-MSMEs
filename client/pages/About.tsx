import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { ArrowRight, Globe, Users, Zap, Shield, BarChart3, CheckCircle, Star, Award, Target, Sparkles, TrendingUp, Heart } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useLanguage } from '../context/LanguageContext';
import { motion } from "framer-motion";
import OndcLogo from '../components/OndcLogo';
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";

export default function About() {
  const { t } = useLanguage();
  const { isSignedIn } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50/90 via-white/95 to-violet-50/90 dark:from-purple-900/30 dark:via-gray-900/90 dark:to-violet-900/30">
      {/* Enhanced Background */}
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(120,119,198,0.1),transparent_50%)] dark:bg-[radial-gradient(circle_at_20%_50%,rgba(120,119,198,0.05),transparent_50%)] -z-10"></div>
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,119,198,0.1),transparent_50%)] dark:bg-[radial-gradient(circle_at_80%_20%,rgba(255,119,198,0.05),transparent_50%)] -z-10"></div>
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_40%_80%,rgba(139,92,246,0.08),transparent_50%)] dark:bg-[radial-gradient(circle_at_40%_80%,rgba(139,92,246,0.03),transparent_50%)] -z-10"></div>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20">
        <div className="absolute inset-0 bg-gradient-to-r from-purple-100/40 via-transparent to-violet-100/40 dark:from-purple-900/20 dark:via-transparent dark:to-violet-900/20"></div>
        <div className="relative container mx-auto px-4 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight mb-6 leading-tight"
            >
              <span className="bg-gradient-to-r from-gray-900 via-purple-900 to-violet-900 dark:from-white dark:via-purple-200 dark:to-violet-200 bg-clip-text text-transparent">
                {t('about.title')}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-lg md:text-xl text-gray-700 dark:text-gray-300 mb-8 leading-relaxed max-w-3xl mx-auto"
            >
              {t('about.subtitle')}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="flex flex-wrap justify-center gap-4 mb-8"
            >
              {[
                { icon: Globe, text: t('about.badge1'), color: 'from-blue-500 to-cyan-500', bgColor: 'bg-blue-50 dark:bg-blue-900/20' },
                { icon: Users, text: t('about.badge2'), color: 'from-green-500 to-emerald-500', bgColor: 'bg-green-50 dark:bg-green-900/20' },
                { icon: Target, text: t('about.badge3'), color: 'from-purple-500 to-violet-500', bgColor: 'bg-purple-50 dark:bg-purple-900/20' }
              ].map((badge, index) => (
                <motion.div
                  key={index}
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full ${badge.bgColor} border border-white/50 dark:border-gray-700/50 backdrop-blur-sm shadow-md hover:shadow-lg transition-all duration-300`}
                >
                  <div className={`p-1.5 rounded-full bg-gradient-to-r ${badge.color} text-white`}>
                    <badge.icon className="h-3 w-3" />
                  </div>
                  <span className="font-medium text-gray-800 dark:text-gray-200 text-sm">{badge.text}</span>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* What is ONDC Section */}
      <section className="py-16 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-purple-50/30 to-transparent dark:via-purple-900/10"></div>
        <div className="relative container mx-auto px-4 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="max-w-5xl mx-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              viewport={{ once: true }}
              className="glass-morphism dark:glass-morphism-dark rounded-2xl border border-white/20 dark:border-gray-700/50 shadow-xl backdrop-blur-xl overflow-hidden"
            >
              <div className="bg-gradient-to-r from-purple-600/10 via-violet-600/10 to-purple-600/10 dark:from-purple-600/5 dark:via-violet-600/5 dark:to-purple-600/5 p-8 md:p-10">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                  viewport={{ once: true }}
                  className="text-center mb-8"
                >
                  <CardTitle className="text-3xl md:text-4xl font-bold mb-4 bg-gradient-to-r from-purple-600 to-violet-600 bg-clip-text text-transparent">
                    {t('about.whatIsTitle')}
                  </CardTitle>
                  <CardDescription className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
                    {t('about.whatIsDesc')}
                  </CardDescription>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  viewport={{ once: true }}
                  className="mb-10"
                >
                  <p className="text-base text-gray-700 dark:text-gray-300 leading-relaxed max-w-3xl mx-auto">
                    {t('about.whatIsContent')}
                  </p>
                </motion.div>

                <div className="grid lg:grid-cols-2 gap-8">
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                    viewport={{ once: true }}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-emerald-500 rounded-lg flex items-center justify-center">
                        <Target className="h-5 w-5 text-white" />
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t('about.objectivesTitle')}</h3>
                    </div>
                    <div className="space-y-3">
                      {[
                        t('about.objective1'),
                        t('about.objective2'),
                        t('about.objective3'),
                        t('about.objective4')
                      ].map((objective, index) => (
                        <motion.div
                          key={index}
                          initial={{ opacity: 0, x: -20 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.4, delay: 0.5 + index * 0.1 }}
                          viewport={{ once: true }}
                          className="flex items-start gap-3 p-3 rounded-lg bg-white/50 dark:bg-gray-800/50 border border-white/30 dark:border-gray-600/30 hover:bg-white/70 dark:hover:bg-gray-800/70 transition-all duration-300"
                        >
                          <div className="w-6 h-6 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                            <CheckCircle className="h-3 w-3 text-white" />
                          </div>
                          <span className="text-gray-700 dark:text-gray-300 leading-relaxed text-sm">{objective}</span>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                    viewport={{ once: true }}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
                        <TrendingUp className="h-5 w-5 text-white" />
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t('about.howItWorksTitle')}</h3>
                    </div>
                    <div className="space-y-3">
                      {[
                        { step: '1', text: t('about.step1'), color: 'from-purple-500 to-violet-500' },
                        { step: '2', text: t('about.step2'), color: 'from-blue-500 to-cyan-500' },
                        { step: '3', text: t('about.step3'), color: 'from-green-500 to-emerald-500' },
                        { step: '4', text: t('about.step4'), color: 'from-orange-500 to-red-500' }
                      ].map((step, index) => (
                        <motion.div
                          key={index}
                          initial={{ opacity: 0, x: 20 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.4, delay: 0.5 + index * 0.1 }}
                          viewport={{ once: true }}
                          className="flex items-center gap-3 p-3 rounded-lg bg-white/50 dark:bg-gray-800/50 border border-white/30 dark:border-gray-600/30 hover:bg-white/70 dark:hover:bg-gray-800/70 transition-all duration-300"
                        >
                          <div className={`w-8 h-8 bg-gradient-to-r ${step.color} rounded-full flex items-center justify-center font-bold text-white shadow-lg text-sm`}>
                            {step.step}
                          </div>
                          <span className="text-gray-700 dark:text-gray-300 leading-relaxed flex-1 text-sm">{step.text}</span>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-50/60 via-violet-50/40 to-pink-50/60 dark:from-purple-900/20 dark:via-violet-900/10 dark:to-pink-900/20"></div>
        <div className="relative container mx-auto px-4 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6 bg-gradient-to-r from-purple-600 via-violet-600 to-pink-600 bg-clip-text text-transparent">
              {t('about.benefitsTitle')}
            </h2>
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed">
              {t('about.benefitsDesc')}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {[
              {
                icon: Users,
                title: t('about.forSellersTitle'),
                benefits: [
                  t('about.sellerBenefit1'),
                  t('about.sellerBenefit2'),
                  t('about.sellerBenefit3')
                ],
                gradient: "from-green-500 to-emerald-500",
                bgGradient: "from-green-50/80 to-emerald-50/80 dark:from-green-900/30 dark:to-emerald-900/30",
                delay: 0
              },
              {
                icon: Heart,
                title: t('about.forBuyersTitle'),
                benefits: [
                  t('about.buyerBenefit1'),
                  t('about.buyerBenefit2'),
                  t('about.buyerBenefit3')
                ],
                gradient: "from-blue-500 to-cyan-500",
                bgGradient: "from-blue-50/80 to-cyan-50/80 dark:from-blue-900/30 dark:to-cyan-900/30",
                delay: 0.1
              },
              {
                icon: Award,
                title: t('about.forEconomyTitle'),
                benefits: [
                  t('about.economyBenefit1'),
                  t('about.economyBenefit2'),
                  t('about.economyBenefit3')
                ],
                gradient: "from-orange-500 to-red-500",
                bgGradient: "from-orange-50/80 to-red-50/80 dark:from-orange-900/30 dark:to-red-900/30",
                delay: 0.2
              }
            ].map((benefit, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: benefit.delay }}
                viewport={{ once: true }}
                whileHover={{ y: -4, scale: 1.02 }}
                className="group"
              >
                <Card className={`h-full backdrop-blur-xl border border-white/30 dark:border-gray-700/50 shadow-xl hover:shadow-2xl transition-all duration-500 overflow-hidden bg-gradient-to-br ${benefit.bgGradient}`}>
                  <CardHeader className="text-center pb-4">
                    <motion.div
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      className={`w-12 h-12 mx-auto mb-4 rounded-xl bg-gradient-to-r ${benefit.gradient} flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300`}
                    >
                      <benefit.icon className="h-6 w-6 text-white" />
                    </motion.div>
                    <CardTitle className="text-lg font-bold text-gray-900 dark:text-white group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-gray-900 group-hover:to-gray-600 dark:group-hover:from-white dark:group-hover:to-gray-300 group-hover:bg-clip-text transition-all duration-300">
                      {benefit.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <ul className="space-y-3">
                      {benefit.benefits.map((item, itemIndex) => (
                        <motion.li
                          key={itemIndex}
                          initial={{ opacity: 0, x: -20 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.4, delay: benefit.delay + itemIndex * 0.1 }}
                          viewport={{ once: true }}
                          className="flex items-start gap-2 p-2 rounded-md bg-white/40 dark:bg-gray-800/40 border border-white/20 dark:border-gray-600/20 hover:bg-white/60 dark:hover:bg-gray-800/60 transition-all duration-300"
                        >
                          <div className={`w-1.5 h-1.5 rounded-full bg-gradient-to-r ${benefit.gradient} mt-2 flex-shrink-0`}></div>
                          <span className="text-gray-700 dark:text-gray-300 leading-relaxed text-sm">{item}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Network Participants */}
      <section className="py-16 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-gray-50/50 to-transparent dark:via-gray-900/20"></div>
        <div className="relative container mx-auto px-4 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6 bg-gradient-to-r from-gray-900 via-purple-900 to-violet-900 dark:from-white dark:via-purple-200 dark:to-violet-200 bg-clip-text text-transparent">
              {t('about.participantsTitle')}
            </h2>
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto leading-relaxed">
              {t('about.participantsDesc')}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {[
              {
                icon: Shield,
                title: t('about.buyerAppsTitle'),
                description: t('about.buyerAppsDesc'),
                gradient: "from-purple-500 to-violet-500",
                bgGradient: "from-purple-50/80 to-violet-50/80 dark:from-purple-900/30 dark:to-violet-900/30",
                delay: 0
              },
              {
                icon: Star,
                title: t('about.sellerAppsTitle'),
                description: t('about.sellerAppsDesc'),
                gradient: "from-green-500 to-emerald-500",
                bgGradient: "from-green-50/80 to-emerald-50/80 dark:from-green-900/30 dark:to-emerald-900/30",
                delay: 0.1
              },
              {
                icon: BarChart3,
                title: t('about.gatewayTitle'),
                description: t('about.gatewayDesc'),
                gradient: "from-blue-500 to-cyan-500",
                bgGradient: "from-blue-50/80 to-cyan-50/80 dark:from-blue-900/30 dark:to-cyan-900/30",
                delay: 0.2
              },
              {
                icon: Target,
                title: t('about.logisticsTitle'),
                description: t('about.logisticsDesc'),
                gradient: "from-orange-500 to-red-500",
                bgGradient: "from-orange-50/80 to-red-50/80 dark:from-orange-900/30 dark:to-red-900/30",
                delay: 0.3
              }
            ].map((participant, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: participant.delay }}
                viewport={{ once: true }}
                whileHover={{ y: -4, scale: 1.02 }}
                className="group text-center"
              >
                <div className={`relative p-6 rounded-2xl bg-gradient-to-br ${participant.bgGradient} border border-white/30 dark:border-gray-700/50 shadow-lg hover:shadow-xl transition-all duration-500 backdrop-blur-sm overflow-hidden`}>
                  <motion.div
                    whileHover={{ scale: 1.1, rotate: 5 }}
                    className={`w-14 h-14 mx-auto mb-4 rounded-xl bg-gradient-to-r ${participant.gradient} flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300`}
                  >
                    <participant.icon className="h-7 w-7 text-white" />
                  </motion.div>

                  <h3 className="text-lg font-bold mb-3 text-gray-900 dark:text-white group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-gray-900 group-hover:to-gray-600 dark:group-hover:from-white dark:group-hover:to-gray-300 group-hover:bg-clip-text transition-all duration-300">
                    {participant.title}
                  </h3>

                  <p className="text-gray-600 dark:text-gray-400 leading-relaxed text-sm group-hover:text-gray-700 dark:group-hover:text-gray-300 transition-colors duration-300">
                    {participant.description}
                  </p>

                  <div className={`absolute inset-0 bg-gradient-to-br ${participant.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-500 rounded-2xl`}></div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="py-16 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-purple-600 via-violet-600 to-purple-800"></div>
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_25%,rgba(255,255,255,0.1),transparent_50%)]"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_75%,rgba(255,255,255,0.05),transparent_50%)]"></div>
        </div>
        <div className="relative container mx-auto px-4 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6 text-white">
              {t('about.impactTitle')}
            </h2>
            <p className="text-lg md:text-xl text-purple-100 max-w-2xl mx-auto leading-relaxed">
              {t('about.impactDesc')}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {[
              { number: t('about.stat.sellersCount'), label: t('about.stat.sellersLabel'), icon: Users, color: "from-green-400 to-emerald-400", delay: 0 },
              { number: t('about.stat.buyersCount'), label: t('about.stat.buyersLabel'), icon: Heart, color: "from-blue-400 to-cyan-400", delay: 0.1 },
              { number: t('about.stat.appsCount'), label: t('about.stat.appsLabel'), icon: Shield, color: "from-purple-400 to-violet-400", delay: 0.2 },
              { number: t('about.stat.valueCount'), label: t('about.stat.valueLabel'), icon: TrendingUp, color: "from-orange-400 to-red-400", delay: 0.3 }
            ].map((stat, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.8, y: 20 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.5, delay: stat.delay }}
                viewport={{ once: true }}
                whileHover={{ scale: 1.05, y: -3 }}
                className="group text-center"
              >
                <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/20 hover:bg-white/20 transition-all duration-500 shadow-xl hover:shadow-2xl">
                  <motion.div
                    whileHover={{ scale: 1.1, rotate: 5 }}
                    className={`w-12 h-12 mx-auto mb-4 rounded-xl bg-gradient-to-r ${stat.color} flex items-center justify-center shadow-lg`}
                  >
                    <stat.icon className="h-6 w-6 text-white" />
                  </motion.div>

                  <motion.div
                    initial={{ scale: 0 }}
                    whileInView={{ scale: 1 }}
                    transition={{ duration: 0.5, delay: stat.delay + 0.2, type: "spring", bounce: 0.4 }}
                    viewport={{ once: true }}
                    className={`text-3xl md:text-4xl font-bold mb-3 bg-gradient-to-r ${stat.color} bg-clip-text text-transparent`}
                  >
                    {stat.number}
                  </motion.div>

                  <div className="text-purple-100 text-base font-medium group-hover:text-white transition-colors duration-300">
                    {stat.label}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-50/80 via-white/90 to-violet-50/80 dark:from-purple-900/30 dark:via-gray-900/80 dark:to-violet-900/30"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(120,119,198,0.05),transparent_70%)]"></div>
        <div className="relative container mx-auto px-4 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="max-w-4xl mx-auto text-center"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              viewport={{ once: true }}
              className="mb-6"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-purple-100 to-violet-100 dark:from-purple-900/50 dark:to-violet-900/50 border border-purple-200/50 dark:border-purple-700/50 backdrop-blur-sm">
                <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400 animate-pulse" />
                <span className="text-purple-700 dark:text-purple-300 font-medium text-sm">{t('about.ctaTitle')}</span>
                <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400 animate-pulse" />
              </div>
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              viewport={{ once: true }}
              className="text-2xl md:text-3xl lg:text-4xl font-bold mb-6 leading-tight"
            >
              <span className="bg-gradient-to-r from-gray-900 via-purple-900 to-violet-900 dark:from-white dark:via-purple-200 dark:to-violet-200 bg-clip-text text-transparent">
                {t('about.ctaTitle')}
              </span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              viewport={{ once: true }}
              className="text-lg md:text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-3xl mx-auto leading-relaxed"
            >
              {t('about.ctaDesc')}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              viewport={{ once: true }}
              className="flex flex-col sm:flex-row gap-4 justify-center items-center"
            >
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Button
                  onClick={() => {
                    if (isSignedIn) {
                      navigate("/guided-setup");
                    } else {
                      toast.error(t('auth.restrictedAccess'), {
                        description: t('auth.restrictedAccessDesc'),
                        action: {
                          label: t('nav.login'),
                          onClick: () => navigate("/sign-in")
                        },
                      });
                    }
                  }}
                  size="lg"
                  className="bg-gradient-to-r from-purple-600 via-purple-700 to-violet-700 hover:from-purple-700 hover:via-purple-800 hover:to-violet-800 text-white shadow-xl hover:shadow-purple-500/25 transition-all duration-500 transform hover:-translate-y-1 hover:scale-105 rounded-lg px-6 py-3 text-base font-semibold group"
                >
                  {t('about.startOnboarding')}
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform duration-300" />
                </Button>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Link to="/">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-2 border-purple-200 text-purple-700 hover:bg-purple-50 hover:border-purple-300 dark:border-purple-700 dark:text-purple-300 dark:hover:bg-purple-900/30 dark:hover:border-purple-600 shadow-lg hover:shadow-xl transition-all duration-500 rounded-lg px-6 py-3 text-base font-semibold"
                  >
                    {t('about.learnMore')}
                  </Button>
                </Link>
              </motion.div>
            </motion.div>

            {/* Additional visual elements */}
            <div className="mt-10 flex justify-center">
              <div className="flex items-center gap-6 opacity-60">
                <div className="w-12 h-12 bg-gradient-to-r from-green-400 to-emerald-400 rounded-full flex items-center justify-center animate-bounce" style={{ animationDelay: '0s' }}>
                  <Users className="h-6 w-6 text-white" />
                </div>
                <div className="w-12 h-12 bg-gradient-to-r from-blue-400 to-cyan-400 rounded-full flex items-center justify-center animate-bounce" style={{ animationDelay: '0.2s' }}>
                  <Heart className="h-6 w-6 text-white" />
                </div>
                <div className="w-12 h-12 bg-gradient-to-r from-purple-400 to-violet-400 rounded-full flex items-center justify-center animate-bounce" style={{ animationDelay: '0.4s' }}>
                  <TrendingUp className="h-6 w-6 text-white" />
                </div>
                <div className="w-12 h-12 bg-gradient-to-r from-orange-400 to-red-400 rounded-full flex items-center justify-center animate-bounce" style={{ animationDelay: '0.6s' }}>
                  <Award className="h-6 w-6 text-white" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}