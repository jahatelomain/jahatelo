'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { UserPayload } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/adminModules';
import AccessDenied from '@/components/admin/AccessDenied';
import { getMotelAnalyticsAccess } from '@/lib/domain/motels/planPresentation';
import { ToastProvider } from '@/contexts/ToastContext';
import { Toaster } from 'sonner';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  CreditCard,
  Image as ImageIcon,
  Inbox,
  Globe2,
  LayoutDashboard,
  Megaphone,
  ScanLine,
  Settings2,
  Sparkles,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/admin/login';
  const [user, setUser] = useState<UserPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    'Publicidad': false,
    'Configuración': false,
  });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const hamburgerRef = useRef<HTMLButtonElement | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isLoginPage) {
      setLoading(false);
      setUser(null);
      return;
    }

    let mounted = true;

    const fetchUser = async () => {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await response.json();
        if (!mounted) return;
        const adminModule = getModuleFromPath(pathname);
        if (adminModule && data.user && !hasModuleAccess(data.user, adminModule)) {
          setUser(data.user);
          setLoading(false);
          router.push('/admin');
          return;
        }
        setUser(data.user || null);
      } catch (error) {
        console.error('Error fetching user:', error);
        if (!mounted) return;
        setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchUser();

    return () => {
      mounted = false;
    };
  }, [isLoginPage, pathname, router]);

  // Auto-expand section if current path matches
  useEffect(() => {
    if (pathname.startsWith('/admin/notifications') || pathname.startsWith('/admin/banners')) {
      setExpandedSections(prev => ({ ...prev, 'Publicidad': true }));
    }
    if (pathname.startsWith('/admin/users') || pathname.startsWith('/admin/roles') || pathname.startsWith('/admin/audit') || pathname.startsWith('/admin/configuracion')) {
      setExpandedSections(prev => ({ ...prev, 'Configuración': true }));
    }
    if (pathname.startsWith('/admin/motels') || pathname.startsWith('/admin/amenities') || pathname.startsWith('/admin/promos')) {
      setExpandedSections(prev => ({ ...prev, 'Gestión de moteles': true }));
    }
    if (pathname.startsWith('/admin/prospects') || pathname.startsWith('/admin/analytics') || pathname.startsWith('/admin/seo')) {
      setExpandedSections(prev => ({ ...prev, 'Comercial': true }));
    }
    if (pathname.startsWith('/admin/operations') || pathname.startsWith('/admin/inbox') || pathname.startsWith('/admin/reports')) {
      setExpandedSections(prev => ({ ...prev, 'Operación': true }));
    }
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/admin/login');
      router.refresh();
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  // Focus trap + restaurar foco al cerrar sidebar mobile
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const sidebar = sidebarRef.current;
    if (!sidebar) return;

    const focusableSelector =
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const getFocusable = () =>
      Array.from(sidebar.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (el) => !el.hasAttribute('aria-hidden') && el.offsetParent !== null,
      );

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === first || !sidebar.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !sidebar.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    // Enfocar primer elemento al abrir
    requestAnimationFrame(() => {
      const focusable = getFocusable();
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        sidebar.focus();
      }
    });

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  // Restaurar foco al botón hamburger cuando se cierra el sidebar
  useEffect(() => {
    if (!mobileMenuOpen && hamburgerRef.current) {
      hamburgerRef.current.focus();
    }
  }, [mobileMenuOpen]);

  const exactActivePaths = new Set(['/admin/analytics']);

  const isActive = (path: string) => {
    if (path === '/admin') {
      return pathname === '/admin';
    }
    if (exactActivePaths.has(path)) {
      return pathname === path;
    }
    // Exact match primero, luego startsWith solo si el siguiente char es '/' o fin
    if (pathname === path) return true;
    return pathname.startsWith(path + '/');
  };

  const toggleSection = (sectionName: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionName]: !prev[sectionName]
    }));
  };

  type BreadcrumbSegment = { label: string; href?: string };

  const getBreadcrumbSegments = (): BreadcrumbSegment[] => {
    if (pathname === '/admin') return [{ label: 'Inicio' }];

    // Detectar sub-rutas específicas antes que las genéricas
    if (pathname.startsWith('/admin/analytics/visitors')) {
      return [
        { label: 'Comercial', href: undefined },
        { label: 'Analítica', href: '/admin/analytics' },
        { label: 'Visitantes' },
      ];
    }
    if (pathname.startsWith('/admin/analytics')) {
      return [
        { label: 'Comercial', href: undefined },
        { label: 'Analítica' },
      ];
    }
    if (pathname.startsWith('/admin/seo')) {
      return [
        { label: 'Comercial', href: undefined },
        { label: 'SEO y Search Console' },
      ];
    }
    if (pathname.startsWith('/admin/prospects')) {
      return [
        { label: 'Comercial', href: undefined },
        { label: 'Prospectos' },
      ];
    }
    if (pathname.startsWith('/admin/motels')) return [{ label: 'Gestión de moteles', href: undefined }, { label: 'Moteles' }];
    if (pathname.startsWith('/admin/amenities')) return [{ label: 'Gestión de moteles', href: undefined }, { label: 'Amenities' }];
    if (pathname.startsWith('/admin/promos')) return [{ label: 'Gestión de moteles', href: undefined }, { label: 'Promos' }];
    if (pathname.startsWith('/admin/notifications')) return [{ label: 'Publicidad', href: undefined }, { label: 'Notificaciones' }];
    if (pathname.startsWith('/admin/banners')) return [{ label: 'Publicidad', href: undefined }, { label: 'Anuncios destacados' }];
    if (pathname.startsWith('/admin/operations')) return [{ label: 'Operación', href: undefined }, { label: 'Tareas pendientes' }];
    if (pathname.startsWith('/admin/inbox')) return [{ label: 'Operación', href: undefined }, { label: 'Mensajes' }];
    if (pathname.startsWith('/admin/reports')) return [{ label: 'Operación', href: undefined }, { label: 'Reportes' }];
    if (pathname.startsWith('/admin/users')) return [{ label: 'Configuración', href: undefined }, { label: 'Usuarios' }];
    if (pathname.startsWith('/admin/roles')) return [{ label: 'Configuración', href: undefined }, { label: 'Perfiles de acceso' }];
    if (pathname.startsWith('/admin/audit')) return [{ label: 'Configuración', href: undefined }, { label: 'Auditoría' }];
    if (pathname.startsWith('/admin/configuracion')) return [{ label: 'Configuración', href: undefined }, { label: 'Configuración' }];
    if (pathname.startsWith('/admin/financiero')) return [{ label: 'Financiero' }];
    if (pathname.startsWith('/admin/canjear-codigo')) return [{ label: 'Canjear código' }];
    return [{ label: 'Admin' }];
  };

  const renderBreadcrumb = () => {
    const segments = getBreadcrumbSegments();
    return (
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px]">
        <Link href="/admin" className="text-[#9ca3af] hover:text-[#b5547a] transition-colors font-medium">
          Inicio
        </Link>
        {segments.map((segment, idx) => {
          const isLast = idx === segments.length - 1;
          return (
            <span key={idx} className="flex items-center gap-1.5">
              <span className="text-[#e5e7eb] select-none text-[11px]">/</span>
              {isLast || !segment.href ? (
                <span
                  className={`font-semibold ${isLast ? 'text-[#111827]' : 'text-[#6b7280]'}`}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {segment.label}
                </span>
              ) : (
                <Link
                  href={segment.href}
                  className="text-[#b5547a] hover:text-[#9c4468] transition-colors font-medium"
                >
                  {segment.label}
                </Link>
              )}
            </span>
          );
        })}
      </nav>
    );
  };

  type NavItem = {
    href: string;
    label: string;
    roles: ('SUPERADMIN' | 'MOTEL_ADMIN')[];
  };

  type NavSection = {
    section: string;
    items: NavItem[];
    collapsible?: boolean;
  };

  type NavElement = NavItem | NavSection;

  const navStructure: Array<NavElement | null> = [
    { href: '/admin', label: 'Inicio', roles: ['SUPERADMIN', 'MOTEL_ADMIN'] },
    user?.role === 'MOTEL_ADMIN' && user.motelId
      ? {
          href: `/admin/motels/${user.motelId}`,
          label: 'Gestión de motel',
          roles: ['MOTEL_ADMIN'],
        }
      : {
          section: 'Gestión de moteles',
          collapsible: true,
          items: [
            { href: '/admin/motels', label: 'Moteles', roles: ['SUPERADMIN', 'MOTEL_ADMIN'] },
            { href: '/admin/amenities', label: 'Amenities', roles: ['SUPERADMIN'] },
            { href: '/admin/promos', label: 'Promos', roles: ['SUPERADMIN'] },
          ],
        },
    user?.role === 'MOTEL_ADMIN' && getMotelAnalyticsAccess(user.motelPlan) !== 'NONE'
      ? { href: '/admin/analytics', label: 'Analítica', roles: ['MOTEL_ADMIN'] }
      : user?.role === 'MOTEL_ADMIN'
        ? null
      : {
          section: 'Comercial',
          collapsible: true,
          items: [
            { href: '/admin/prospects', label: 'Prospectos', roles: ['SUPERADMIN'] },
            { href: '/admin/analytics', label: 'Analítica', roles: ['SUPERADMIN', 'MOTEL_ADMIN'] },
            { href: '/admin/analytics/visitors', label: 'Visitantes', roles: ['SUPERADMIN'] },
            { href: '/admin/seo', label: 'SEO y Search Console', roles: ['SUPERADMIN'] },
          ],
        },
    ...(user?.role === 'MOTEL_ADMIN'
      ? [{ href: '/admin/canjear-codigo', label: 'Canjear código', roles: ['MOTEL_ADMIN'] } as NavItem]
      : []),
    { href: '/admin/financiero', label: 'Financiero', roles: ['SUPERADMIN', 'MOTEL_ADMIN'] },
    {
      section: 'Publicidad',
      collapsible: true,
      items: [
        { href: '/admin/notifications', label: 'Notificaciones', roles: ['SUPERADMIN'] },
        { href: '/admin/banners', label: 'Anuncios destacados', roles: ['SUPERADMIN'] },
      ],
    },
    {
      section: 'Operación',
      collapsible: true,
      items: [
        { href: '/admin/operations', label: 'Tareas pendientes', roles: ['SUPERADMIN'] },
        { href: '/admin/inbox', label: 'Mensajes', roles: ['SUPERADMIN'] },
        { href: '/admin/reports', label: 'Reportes', roles: ['SUPERADMIN'] },
      ],
    },
    {
      section: 'Configuración',
      collapsible: true,
      items: [
        { href: '/admin/users', label: 'Usuarios', roles: ['SUPERADMIN'] },
        { href: '/admin/audit', label: 'Auditoría', roles: ['SUPERADMIN'] },
        { href: '/admin/configuracion', label: 'Configuración', roles: ['SUPERADMIN'] },
      ],
    },
  ];

  const isNavSection = (element: NavElement): element is NavSection => {
    return 'section' in element;
  };

  const getModuleFromPath = (path: string) => {
    if (path === '/admin') return 'dashboard';
    if (path.startsWith('/admin/motels')) return 'motels';
    if (path.startsWith('/admin/promos')) return 'promos';
    if (path.startsWith('/admin/amenities')) return 'amenities';
    if (path.startsWith('/admin/users')) return 'users';
    if (path.startsWith('/admin/roles')) return 'configuracion';
    if (path.startsWith('/admin/prospects')) return 'prospects';
    if (path.startsWith('/admin/seo')) return 'analytics';
    if (path.startsWith('/admin/financiero')) return 'financiero';
    // Para motel admin, Analytics se limita en API a su propio motel y usa el
    // permiso operativo de Moteles. Superadmin conserva acceso total.
    if (path.startsWith('/admin/analytics')) return 'motels';
    if (path.startsWith('/admin/canjear-codigo')) return 'motels';
    if (path.startsWith('/admin/notifications')) return 'notifications';
    if (path.startsWith('/admin/banners')) return 'banners';
    if (path.startsWith('/admin/audit')) return 'audit';
    if (path.startsWith('/admin/inbox')) return 'inbox';
    if (path.startsWith('/admin/reports')) return 'inbox';
    if (path.startsWith('/admin/operations')) return 'dashboard';
    if (path.startsWith('/admin/configuracion')) return 'configuracion';
    return null;
  };

  // Filtrar navegación según el rol del usuario
  const filterNavItem = (item: NavItem) => {
    if (!user?.role) return false;
    const adminModule = getModuleFromPath(item.href);
    return item.roles.includes(user.role as 'SUPERADMIN' | 'MOTEL_ADMIN') &&
           hasModuleAccess(user, adminModule || 'dashboard');
  };

  const filteredNavStructure: NavElement[] = navStructure
    .filter((element): element is NavElement => element !== null)
    .map((element) => {
      if (isNavSection(element)) {
        const filteredItems = element.items.filter(filterNavItem);
        return filteredItems.length > 0 ? { ...element, items: filteredItems } : null;
      } else {
        return filterNavItem(element) ? element : null;
      }
    })
    .filter((element): element is NavElement => element !== null);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="text-slate-500">Cargando panel...</div>
      </div>
    );
  }

  const currentModule = getModuleFromPath(pathname);
  if (!loading && !isLoginPage && currentModule && !hasModuleAccess(user, currentModule)) {
    return (
      <div className="min-h-screen bg-slate-100">
        <AccessDenied module={currentModule} requiredRole={user?.role} />
      </div>
    );
  }

  const profileInitials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AD';

  const getNavIcon = (href: string): LucideIcon => {
    if (href === '/admin') return LayoutDashboard;
    if (href.startsWith('/admin/motels')) return Building2;
    if (href.startsWith('/admin/amenities')) return Sparkles;
    if (href.startsWith('/admin/promos')) return Ticket;
    if (href.startsWith('/admin/prospects')) return Users;
    if (href.startsWith('/admin/analytics')) return BarChart3;
    if (href.startsWith('/admin/seo')) return Globe2;
    if (href.startsWith('/admin/canjear-codigo')) return ScanLine;
    if (href.startsWith('/admin/financiero')) return CreditCard;
    if (href.startsWith('/admin/notifications')) return Bell;
    if (href.startsWith('/admin/banners')) return ImageIcon;
    if (href.startsWith('/admin/inbox')) return Inbox;
    if (href.startsWith('/admin/reports')) return Inbox;
    if (href.startsWith('/admin/operations')) return Inbox;
    return Settings2;
  };

  const getSectionIcon = (section: string): LucideIcon => {
    if (section === 'Gestión de moteles') return Building2;
    if (section === 'Comercial') return BarChart3;
    if (section === 'Publicidad') return Megaphone;
    return Settings2;
  };

  const renderNavItem = (item: NavItem, onClick?: () => void) => {
    const active = isActive(item.href);
    const Icon = getNavIcon(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClick}
        className={`group flex min-h-[38px] items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors duration-150 ${
          active
            ? 'bg-[#fdf2f6] text-[#b5547a] font-semibold'
            : 'text-[#6b7280] hover:bg-[#f8f9fb] hover:text-[#111827] font-medium'
        }`}
      >
        <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-[#b5547a]' : 'text-[#9ca3af] group-hover:text-[#6b7280]'}`} strokeWidth={2} />
        <span>{item.label}</span>
      </Link>
    );
  };

  const renderSection = (section: NavSection, isMobile: boolean = false) => {
    const isExpanded = expandedSections[section.section];
    const isCollapsible = section.collapsible;
    const hasActiveItem = section.items.some((item) => isActive(item.href));
    const SectionIcon = getSectionIcon(section.section);

    if (!isCollapsible) {
      // Non-collapsible section (original behavior)
      return (
        <div key={section.section}>
          <div className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {section.section}
          </div>
          <ul className="space-y-1">
            {section.items.map((item) => (
              <li key={item.href}>
                {renderNavItem(item, isMobile ? () => setMobileMenuOpen(false) : undefined)}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    // Collapsible section
    return (
      <div key={section.section}>
        <button
          onClick={() => toggleSection(section.section)}
          aria-expanded={isExpanded}
          aria-controls={`nav-section-${section.section.replace(/\s+/g, '-').toLowerCase()}`}
          className={`group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-semibold transition-colors duration-150 ${
            hasActiveItem
              ? 'text-[#b5547a]'
              : 'text-[#6b7280] hover:text-[#111827]'
          }`}
        >
          <SectionIcon className={`h-[16px] w-[16px] shrink-0 ${hasActiveItem ? 'text-[#b5547a]' : 'text-[#9ca3af]'}`} strokeWidth={2} />
          <span>{section.section}</span>
          <ChevronDown className={`ml-auto h-3.5 w-3.5 transition-transform duration-150 ${hasActiveItem ? 'text-[#b5547a]' : 'text-[#9ca3af]'} ${isExpanded ? 'rotate-180' : ''}`} strokeWidth={2} />
        </button>
        {isExpanded && (
          <ul id={`nav-section-${section.section.replace(/\s+/g, '-').toLowerCase()}`} className="ml-4 mt-0.5 space-y-0.5 border-l border-[#e5e7eb] pl-2.5">
            {section.items.map((item) => (
              <li key={item.href}>
                {renderNavItem(item, isMobile ? () => setMobileMenuOpen(false) : undefined)}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <ToastProvider>
      <Toaster position="top-right" richColors closeButton />
      <div className="min-h-[100dvh] bg-[#f8f9fb] admin-theme text-[#111827]">
        {/* Header limpio */}
        <header className="sticky top-0 z-20 h-14 border-b border-[#e5e7eb] bg-white">
          <div className="px-5 h-full flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                ref={hamburgerRef}
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden text-[#6b7280] hover:text-[#111827] p-1.5 rounded-md hover:bg-[#f8f9fb]"
                aria-expanded={mobileMenuOpen}
                aria-controls="admin-mobile-sidebar"
                aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#b5547a] grid place-items-center text-white text-xs font-bold shrink-0">J</div>
                <div className="hidden sm:flex flex-col">
                  <span className="text-[14px] font-bold text-[#111827] leading-tight">Jahatelo</span>
                  <span className="text-[11px] text-[#9ca3af] font-medium leading-tight">Admin</span>
                </div>
              </div>
              <div className="hidden md:flex items-center ml-3 pl-3 border-l border-[#e5e7eb]">
                {renderBreadcrumb()}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-[13px] font-semibold text-[#111827] leading-tight">
                  {user?.name || 'Administrador'}
                </span>
                <span className="text-[11px] text-[#9ca3af] leading-tight">{user?.role}</span>
              </div>

              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#b5547a] text-xs font-bold text-white transition-colors hover:bg-[#9c4468] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fdf2f6]"
                  title="Opciones de usuario"
                >
                  {profileInitials}
                </button>
                {menuOpen && (
                  <div className="absolute right-0 z-30 mt-1.5 w-40 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        handleLogout();
                      }}
                      className="w-full px-4 py-2.5 text-left text-[13px] text-[#6b7280] hover:bg-[#f8f9fb] hover:text-[#111827] transition-colors"
                    >
                      Cerrar sesión
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Menu Sidebar */}
      <aside
        id="admin-mobile-sidebar"
        ref={sidebarRef}
        role="dialog"
        aria-modal={mobileMenuOpen ? 'true' : undefined}
        aria-label="Menú de navegación"
        className={`fixed top-14 left-0 bottom-0 w-60 border-r border-[#e5e7eb] bg-white z-40 transform transition-transform duration-200 md:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <nav className="p-3">
          <div className="space-y-0.5">
            {filteredNavStructure.map((element) => {
              if (isNavSection(element)) {
                return renderSection(element, true);
              } else {
                return (
                  <ul key={element.href} className="space-y-0.5">
                    <li>
                      {renderNavItem(element, () => setMobileMenuOpen(false))}
                    </li>
                  </ul>
                );
              }
            })}
          </div>
        </nav>
      </aside>

      <div className="flex">
        {/* Sidebar limpio */}
        <aside className="w-60 min-h-[calc(100vh-56px)] sticky top-14 hidden border-r border-[#e5e7eb] bg-white md:block">
          <nav className="p-3">
            <div className="space-y-0.5">
              {filteredNavStructure.map((element) => {
                if (isNavSection(element)) {
                  return renderSection(element, false);
                } else {
                  return (
                    <ul key={element.href} className="space-y-0.5">
                      <li>
                        {renderNavItem(element)}
                      </li>
                    </ul>
                  );
                }
              })}
            </div>
          </nav>
        </aside>

        {/* Main content */}
        <main className="admin-main-canvas flex-1 min-h-[calc(100dvh-3.5rem)] p-6 md:p-7">
          <div className="max-w-[1200px] mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
    </ToastProvider>
  );
}
