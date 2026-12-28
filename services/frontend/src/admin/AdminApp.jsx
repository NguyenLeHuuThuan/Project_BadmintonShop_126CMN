import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { logoutAccount } from "../api/authApi";
import AuthLayout from "../pages/auth/AuthLayout";
import { adminDestination, groups, views } from "./navigation";
import { AccountAvatar, ConfirmModal, DataTable, Dialog, Icon, KpiCard, KpiGrid, PageHeader } from "./components";
import AdminProfile from "./AdminProfile";
import Orders from "./Orders";
import Products from "./Products";
import Categories from "./Categories";
import Accounts from "./Accounts";
import Dashboard from "./Dashboard";
import "./admin.css";

const ACCOUNT_VIEWS = new Set(["customers", "sellers", "approve-sellers", "stores"]);

function useLogout() {
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    async function logout() {
        if (busy) return;
        setBusy(true);
        setError("");
        try {
            await logoutAccount();
            navigate("/login", {
                replace: true,
                state: { signedOut: true, notice: { kind: "success", text: "Đăng xuất thành công." } },
            });
        } catch {
            setError("Không thể đăng xuất. Vui lòng thử lại.");
            setBusy(false);
        }
    }
    return { logout, busy, error, clearError: () => setError("") };
}

export function AdminForbidden() {
    const { logout, busy, error } = useLogout();
    return <AuthLayout>
        <div className="grid gap-2">
            <h1 className="font-auth-headline text-2xl font-bold">403 · Truy cập bị từ chối</h1>
            <p className="text-auth-muted">Bạn cần tài khoản quản trị để truy cập khu vực này.</p>
        </div>
        {error && <p role="alert" className="text-auth-inline-error">{error}</p>}
        <div className="grid grid-cols-2 gap-2 text-center text-sm font-semibold">
            <Link to="/" className="rounded-lg border border-auth-border p-2 hover:bg-auth-background">Về trang chủ</Link>
            <button type="button" disabled={busy} onClick={logout} className="rounded-lg bg-auth-primary p-2 text-white disabled:opacity-60">
                {busy ? "Đang đăng xuất…" : "Đăng xuất"}
            </button>
        </div>
    </AuthLayout>;
}

function ModulePlaceholder({ view }) {
    const [, title, icon, entity] = views[view];
    return <>
        <PageHeader title={title} description="Phân hệ đang được phát triển." />
        <KpiGrid label="Tổng quan phân hệ"><KpiCard icon={icon} label="Tổng số bản ghi" value="—" /></KpiGrid>
        <section className="ad-card">
            <div className="card-title"><h2>Danh sách</h2></div>
            <DataTable label={title} columns={[entity, "Trạng thái", "Cập nhật"]}>
                <tr><td colSpan={3} className="empty">Chưa có dữ liệu.</td></tr>
            </DataTable>
        </section>
    </>;
}

function AdminLayout({ view, user, children }) {
    const [mobile, setMobile] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const { logout, busy, error, clearError } = useLogout();
    const title = views[view][1];
    const closeMenu = () => setMobile(false);
    const menu = <>
        <Link to="/admin/dashboard" className="brand-link" onClick={closeMenu}>
            <span className="ad-brand"><span className="brand-icon"><Icon>sports_tennis</Icon></span><span>BadmintonShop<small>Quản trị</small></span></span>
        </Link>
        <nav aria-label="Quản trị">
            {groups.map(([section, entries]) => <div key={section} className="nav-group">
                <p>{section}</p>
                {entries.map(([key, label, icon]) => <Link key={key} to={"/admin/" + key} aria-current={key === view ? "page" : undefined} onClick={closeMenu}>
                    <Icon>{icon}</Icon>{label}
                </Link>)}
            </div>)}
        </nav>
        <button type="button" className="ad-signout" onClick={() => { closeMenu(); clearError(); setConfirm(true); }}><Icon>logout</Icon>Đăng xuất</button>
    </>;
    return <div className="ad-workspace">
        <aside className="ad-side">{menu}</aside>
        {mobile && <Dialog title="Menu quản trị" onClose={closeMenu} variant="menu">{menu}</Dialog>}
        <div className="ad-body">
            <header className="ad-top">
                <button type="button" className="icon-btn mobile-toggle" aria-label="Mở menu" aria-expanded={mobile} onClick={() => setMobile(true)}><Icon>menu</Icon></button>
                <nav className="crumb" aria-label="Đường dẫn">
                    <Link to="/admin/dashboard">Quản trị</Link><Icon>chevron_right</Icon><strong aria-current="page">{title}</strong>
                </nav>
                <Link to="/" className="shop-link" aria-label="Xem trang khách hàng"><Icon>open_in_new</Icon><span>Xem trang khách hàng</span></Link>
                <Link className="user-badge" aria-label="Hồ sơ quản trị" title={user.name} to="/admin/profile">
                    <AccountAvatar user={user} />
                    <span className="ad-user-name"><span>{user.name}</span><small>Quản trị viên</small></span>
                </Link>
            </header>
            <main className="ad-main">{children}</main>
        </div>
        {confirm && <ConfirmModal title="Đăng xuất quản trị?" onClose={() => setConfirm(false)} onConfirm={logout}
            confirmLabel="Đăng xuất" busy={busy} error={error} danger>
            Bạn cần đăng nhập lại để tiếp tục quản lý cửa hàng.
        </ConfirmModal>}
    </div>;
}

export default function AdminApp() {
    const { pathname, search, hash } = useLocation();
    const { user, updateUser } = useOutletContext();

    const current = pathname + search + hash;
    const destination = adminDestination(current);

    if (destination !== current)
        return <Navigate replace to={destination} />;

    const view = pathname.slice(7);

    return (
        <div className="admin">
            <AdminLayout view={view} user={user}>

                {view === "dashboard" ? (
                    <Dashboard />
                ) : ACCOUNT_VIEWS.has(view) ? (
                    <Accounts view={view} />
                ) : view === "products" ? (
                    <Products />
                ) : view === "categories" ? (
                    <Categories />
                ) : view === "orders" ? (
                    <Orders admin={user} />
                ) : view === "profile" ? (
                    <AdminProfile
                        key={user.id}
                        user={user}
                        onUpdate={updateUser}
                    />
                ) : (
                    <ModulePlaceholder view={view} />
                )}

            </AdminLayout>
        </div>
    );
}
