import React from 'react';
import { Link } from 'react-router-dom';
import {
  FiCheckCircle,
  FiUsers,
  FiBarChart2,
  FiClipboard,
  FiPlayCircle,
  FiAward,
  FiMessageSquare,
  FiArrowRight,
  FiShield,
} from 'react-icons/fi';

const featureCards = [
  {
    icon: FiPlayCircle,
    title: 'Structured Learning Paths',
    description: 'Organize lessons, videos, documents, and quizzes in a clear learning sequence.',
  },
  {
    icon: FiClipboard,
    title: 'Assignments and Evaluation',
    description: 'Create assignments, collect submissions, and deliver timely feedback and grades.',
  },
  {
    icon: FiBarChart2,
    title: 'Progress Tracking',
    description: 'Track completion, performance, and participation for every enrolled learner.',
  },
  {
    icon: FiUsers,
    title: 'Instructor and Student Workflows',
    description: 'Dedicated experiences for teachers and learners with role-based access and tools.',
  },
  {
    icon: FiMessageSquare,
    title: 'Profile and Communication Ready',
    description: 'Personalized profiles and a foundation for future announcements and messaging.',
  },
  {
    icon: FiShield,
    title: 'Secure Access',
    description: 'Token-based authentication and protected routes for role-specific data privacy.',
  },
];

const roleBenefits = {
  students: [
    'Track your learning progress course by course',
    'Access assignments, quizzes, and feedback in one place',
    'Stay focused with deadlines and activity summaries',
  ],
  instructors: [
    'Build and publish courses quickly',
    'Manage content, assignments, and assessments from a single dashboard',
    'Monitor learner progress and grading workload clearly',
  ],
};

const logoPath = '/thinkshell-logo.png';

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#222222]">
      <header className="sticky top-0 z-30 backdrop-blur bg-[#1C1C1C]/95 border-b border-[#2E2E2E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-[#C9A227]/40 bg-[#2E2E2E] px-2 py-1 shadow-lg shadow-black/30">
              <img
                src={logoPath}
                alt="Thinkshell Logo"
                className="h-11 w-auto object-contain sm:h-12"
              />
            </div>
            <span className="hidden sm:inline font-bold tracking-tight text-[#F5F5F5]">Thinkshell LMS</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-medium text-[#FFFFFF] hover:text-[#C9A227] transition"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#C9A227] text-[#1C1C1C] hover:bg-[#b89220] transition"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-[#F5F5F5] via-[#ececec] to-[#F5F5F5]"></div>
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#C9A227]/20 blur-3xl"></div>
          <div className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-[#2E2E2E]/10 blur-3xl"></div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
            <div className="grid grid-cols-1 gap-12 items-center">
              <div>
                <div className="mb-6 inline-flex items-center justify-center rounded-2xl border border-[#C9A227]/40 bg-[#1C1C1C] px-5 py-3 shadow-xl shadow-black/25">
                  <img
                    src={logoPath}
                    alt="Thinkshell Brand Logo"
                    className="h-24 w-auto object-contain sm:h-28"
                  />
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#C9A227]/40 bg-white px-4 py-1.5 text-xs font-semibold text-[#C9A227] mb-5">
                  <FiAward className="h-3.5 w-3.5" />
                  Modern Mini Learning Management System
                </div>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight text-[#1C1C1C]">
                  Teach Better. Learn Faster. Manage Everything in One LMS.
                </h1>
                <p className="mt-5 text-lg text-[#2E2E2E] max-w-xl">
                  Thinkshell helps instructors create engaging courses and gives students a clear, motivating learning experience with progress tracking, assignments, quizzes, and profile-based personalization.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to="/register"
                    className="inline-flex items-center px-6 py-3 rounded-xl bg-[#1C1C1C] text-[#F5F5F5] font-semibold hover:bg-[#2E2E2E] transition"
                  >
                    Create Free Account
                    <FiArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center px-6 py-3 rounded-xl border border-[#2E2E2E] bg-[#2E2E2E] text-[#FFFFFF] font-semibold hover:bg-[#1C1C1C] transition"
                  >
                    Sign In
                  </Link>
                </div>
                <div className="mt-8 grid grid-cols-3 gap-4 max-w-lg">
                  <div className="bg-[#FFFFFF] rounded-xl border border-[#d6d6d6] p-4">
                    <p className="text-2xl font-bold text-[#1C1C1C]">10+</p>
                    <p className="text-xs text-[#2E2E2E] mt-1">Core LMS Workflows</p>
                  </div>
                  <div className="bg-[#FFFFFF] rounded-xl border border-[#d6d6d6] p-4">
                    <p className="text-2xl font-bold text-[#1C1C1C]">2</p>
                    <p className="text-xs text-[#2E2E2E] mt-1">Role-specific Dashboards</p>
                  </div>
                  <div className="bg-[#FFFFFF] rounded-xl border border-[#d6d6d6] p-4">
                    <p className="text-2xl font-bold text-[#1C1C1C]">24/7</p>
                    <p className="text-xs text-[#2E2E2E] mt-1">Learning Access</p>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        <section className="py-16 bg-[#1C1C1C] border-y border-[#2E2E2E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-[#F5F5F5]">Essential LMS Content Included</h2>
              <p className="mt-3 text-[#d8d8d8]">Everything your mini LMS needs to run modern teaching and learning.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {featureCards.map((feature) => (
                <div key={feature.title} className="rounded-2xl border border-[#3a3a3a] p-6 hover:shadow-md transition bg-[#2E2E2E]">
                  <div className="h-10 w-10 rounded-lg bg-[#C9A227]/15 text-[#C9A227] flex items-center justify-center mb-4">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">{feature.title}</h3>
                  <p className="text-sm text-[#d2d2d2]">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 bg-[#F5F5F5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[#d6d6d6] bg-[#FFFFFF] p-6">
                <h3 className="text-xl font-bold text-[#1C1C1C] mb-4">For Students</h3>
                <div className="space-y-3">
                  {roleBenefits.students.map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <FiCheckCircle className="h-5 w-5 text-[#C9A227] mt-0.5" />
                      <p className="text-sm text-[#1C1C1C]">{item}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-[#d6d6d6] bg-[#FFFFFF] p-6">
                <h3 className="text-xl font-bold text-[#1C1C1C] mb-4">For Instructors</h3>
                <div className="space-y-3">
                  {roleBenefits.instructors.map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <FiCheckCircle className="h-5 w-5 text-[#C9A227] mt-0.5" />
                      <p className="text-sm text-[#1C1C1C]">{item}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 bg-gradient-to-r from-[#1C1C1C] to-[#2E2E2E]">
          <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl font-bold text-[#F5F5F5]">Ready to launch your learning platform?</h2>
            <p className="mt-3 text-[#dfdfdf]">
              Join as student or instructor and start using your upgraded mini LMS today.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/register"
                className="px-6 py-3 rounded-xl bg-[#C9A227] text-[#1C1C1C] font-semibold hover:bg-[#b89220] transition"
              >
                Start Free
              </Link>
              <Link
                to="/login"
                className="px-6 py-3 rounded-xl border border-[#C9A227]/50 text-[#F5F5F5] font-semibold hover:bg-[#C9A227]/10 transition"
              >
                I Already Have an Account
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default LandingPage;
