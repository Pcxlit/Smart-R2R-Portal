import { Link, Navigate, Route, Routes } from "react-router-dom";
import Layout, { RequireRole } from "./components/Layout.jsx";
import About from "./pages/About.jsx";
import Admin from "./pages/Admin.jsx";
import Assistant from "./pages/Assistant.jsx";
import { Login, Register } from "./pages/Auth.jsx";
import { DeviceDetail, Devices, GuideDetail, Hub } from "./pages/Catalog.jsx";
import DesignSystem from "./pages/DesignSystem.jsx";
import Home from "./pages/Home.jsx";
import Impact from "./pages/Impact.jsx";
import { MyRepairs, RepairDetail, Track } from "./pages/Repairs.jsx";
import ShopConsole, { ShopJobDetail } from "./pages/ShopConsole.jsx";
import { NewRequest, ShopDetail, ShopDirectory } from "./pages/Shops.jsx";

function NotFound() {
  return (
    <div className="wrap page">
      <div className="empty">
        <strong>404: nothing at this address</strong>
        <Link className="lime" to="/">Back to the start</Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="assist" element={<Assistant />} />
        <Route path="shops" element={<ShopDirectory />} />
        <Route path="shops/:id" element={<ShopDetail />} />
        <Route path="request/new" element={<NewRequest />} />
        <Route path="hub" element={<Hub />} />
        <Route path="hub/guides/:id" element={<GuideDetail />} />
        <Route path="devices" element={<Devices />} />
        <Route path="devices/:id" element={<DeviceDetail />} />
        <Route path="impact" element={<Impact />} />
        <Route path="track" element={<Track />} />
        <Route path="track/:tid" element={<Track />} />
        <Route path="about" element={<About />} />
        <Route path="design-system" element={<DesignSystem />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        <Route path="repairs" element={<RequireRole roles={["owner"]}><MyRepairs /></RequireRole>} />
        <Route path="repairs/:tid" element={<RequireRole roles={["owner"]}><RepairDetail /></RequireRole>} />
        <Route path="shop" element={<RequireRole roles={["shop_staff"]}><ShopConsole /></RequireRole>} />
        <Route path="shop/jobs/:tid" element={<RequireRole roles={["shop_staff"]}><ShopJobDetail /></RequireRole>} />
        <Route path="admin" element={<RequireRole roles={["admin"]}><Admin /></RequireRole>} />
        <Route path="admin/shops" element={<Navigate to="/admin?tab=verify" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
