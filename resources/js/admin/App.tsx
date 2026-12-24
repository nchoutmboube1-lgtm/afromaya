import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { I18nProvider } from './i18n'
import { SessionProvider, useSession } from './session'
import { ToastProvider } from './components/Toast'
import { Layout } from './components/Layout'
import { canSee, homeFor, type Area } from './permissions'
import { PasswordPage } from './pages/PasswordPage'
import { LoginPage } from './pages/LoginPage'
import { SalesPage } from './pages/SalesPage'
import { OrdersPage } from './pages/OrdersPage'
import { OrderPage } from './pages/OrderPage'
import { WithdrawalsPage } from './pages/WithdrawalsPage'
import { PreparationPage } from './pages/PreparationPage'
import { ProductsPage } from './pages/ProductsPage'
import { ProductPage } from './pages/ProductPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { TeamPage } from './pages/TeamPage'

function Only({ area, children }: { area: Area; children: ReactNode }) {
  const { user } = useSession()
  return canSee(user.role, area) ? children : <Navigate to={homeFor(user.role)} replace />
}

function Home() {
  return <Navigate to={homeFor(useSession().user.role)} replace />
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        {/* Reached from an email, before the person can sign in. */}
        {window.location.pathname.replace(/\/$/, '') === '/admin/passwort' ? <PasswordPage /> : <SessionProvider login={(done) => <LoginPage onSignedIn={done} />}>
          <BrowserRouter basename="/admin">
            <Routes>
              <Route element={<Layout />}>
                <Route path="/sales" element={<Only area="sales"><SalesPage /></Only>} />
                <Route path="/orders" element={<Only area="orders"><OrdersPage /></Only>} />
                <Route path="/orders/:number" element={<Only area="orders"><OrderPage back="/orders" /></Only>} />
                <Route path="/withdrawals" element={<Only area="withdrawals"><WithdrawalsPage /></Only>} />
                <Route path="/preparation" element={<Only area="preparation"><PreparationPage /></Only>} />
                <Route path="/preparation/:number" element={<Only area="preparation"><OrderPage back="/preparation" /></Only>} />
                <Route path="/products" element={<Only area="products"><ProductsPage /></Only>} />
                <Route path="/products/:id" element={<Only area="products"><ProductPage /></Only>} />
                <Route path="/categories" element={<Only area="categories"><CategoriesPage /></Only>} />
                <Route path="/team" element={<Only area="team"><TeamPage /></Only>} />
                <Route path="*" element={<Home />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </SessionProvider>}
      </ToastProvider>
    </I18nProvider>
  )
}
