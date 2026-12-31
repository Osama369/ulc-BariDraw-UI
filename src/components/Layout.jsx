import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
// import axios from "axios";
// import jsPDF from "jspdf";
// import { useSelector, useDispatch } from "react-redux";
// import { showLoading, hideLoading } from '../redux/features/alertSlice';
// import { setUser } from '../redux/features/userSlice';
// imort the FaSignOutAlt
import { FaFile, FaSignOutAlt } from 'react-icons/fa';
// import { setData } from '../redux/features/dataSlice';
import toast from 'react-hot-toast';
import Center from './Center';

import DistributerUsers from '../pages/distributor/DistributerUsers';
// create/edit user now handled in modal from Manage Users
import Spinner from '../components/Spinner'
import "jspdf-autotable";
import {
  FaBook,
  FaCalendarAlt,
  FaCalculator,
  FaInbox,
  FaDice,
  FaUsers,
  FaFileAlt,
  FaSearch,
} from 'react-icons/fa';
import RoleBasedComponent from './RoleBasedRoute';
import { Link } from 'react-router-dom';
import Reports from './Reports';
import Hisab from './Hisab';
import PartyManager from './PartyManager';
import CompactHeader from './CompactHeader';
import UnsavedBar from './UnsavedBar';
import { confirmLogout } from '../utils/unsavedEntries';
import TotalSaleReport from './TotalSaleReport';
import Emails from './Emails';
import SearchBundle from './SearchBundle';
import DistributorDraws from './DistributorDraws';
import WelcomePopup from './WelcomePopup';
import MobileHeader from './mobile/MobileHeader';
import MobileTabs from './mobile/MobileTabs';
import { useIsPhone, isPhoneNow } from '../hooks/useIsPhone';
import { useDrawsAutoSync } from '../hooks/useDrawsAutoSync';
import { firstOpenDraw, isDrawOpen } from '../utils/drawVisibility';
import { setUser } from '../redux/features/userSlice';
import { isOperator, operatorClient } from '../utils/operator';
import { OperatorBar, OperatorClientPicker } from './OperatorClientPicker';
const Layout = () => {
  // Hooks to manage states of the variables
  // State for ledger selection, date, and draw time
  //const [user, setUser] = useState(null);
  // using the redux slice reducer

  // const dispatch = useDispatch();
  // const [loading, setLoading] = useState(true);
  // const [error, setError] = useState("");
   const navigate = useNavigate();
  // const userData = useSelector((state) => state.user);
  // const token = userData?.token || localStorage.getItem("token");
  // console.log(token);


  // const [ledger, setLedger] = useState("LEDGER");
  // const [drawTime, setDrawTime] = useState("11 AM");  // time slot
  // const [drawDate, setDrawDate] = useState(new Date().toISOString().split('T')[0]); // date
  // const [closingTime, setClosingTime] = useState("");
  // const [entries, setEntries] = useState([]);  // table entries
  // const [no, setNo] = useState('');
  // const [f, setF] = useState('');
  // const [s, setS] = useState('');
  // const [selectAll, setSelectAll] = useState(false);
  // const [currentTime, setCurrentTime] = useState(new Date());
  // const [file, setFile] = useState(null);
  
   
//    // logout th user 
//    // utils/auth.js (or inside any component)

const handleLogout = (navigate) => {
  if (!confirmLogout()) return false;
  localStorage.removeItem("token");
  localStorage.removeItem("user"); // if you're storing user info
  // Optionally show a toast
  toast.success("Logged out successfully!");
  // Navigate to login
  navigate("/login");
  return true;
};


 
  const [activeTab, setActiveTab] = useState("Sell Department");
  const isPhone = useIsPhone();
  const [sidebarVisible, setSidebarVisible] = useState(() => !isPhoneNow());
  useEffect(() => { setSidebarVisible(!isPhone); }, [isPhone]);

  const openTab = (tab) => {
    setActiveTab(tab);
    if (isPhone) setSidebarVisible(false);
  };

  // Clients on a phone get the phone screens: header with the draw, bottom tabs, number pad.
  // Distributors keep their screens; on a phone the menu slides over them.
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user?.user);
  const phoneClient = isPhone && !['distributor', 'admin'].includes(user?.role);
  const { draws: phoneDraws } = useDrawsAutoSync({
    tokenCandidates: [localStorage.getItem('token')],
    filterFn: isDrawOpen,
    enabled: phoneClient,
  });
  const [phoneDrawId, setPhoneDrawId] = useState(null);
  const [drawSheetOpen, setDrawSheetOpen] = useState(false);
  const phoneDraw = phoneDraws.find((d) => d._id === phoneDrawId) || null;

  // Start with the earliest open draw; the others are in the draw list.
  useEffect(() => {
    if (!phoneClient || phoneDrawId) return;
    const first = firstOpenDraw(phoneDraws);
    if (first) setPhoneDrawId(first._id);
  }, [phoneClient, phoneDraws, phoneDrawId]);

  const onSellTab = activeTab === "Sell Department";
  const phone = useMemo(() => (phoneClient ? {
    draws: phoneDraws,
    draw: phoneDraw,
    active: onSellTab,
    pickDraw: () => setDrawSheetOpen(true),
  } : null), [phoneClient, phoneDraws, phoneDraw, onSellTab]);

  const phoneLogout = () => {
    if (handleLogout(navigate)) dispatch(setUser(null));
  };

  // An operator first chooses the client it punches entries for.
  const operator = isOperator();
  if (operator && !operatorClient()) return <OperatorClientPicker onLogout={phoneLogout} />;


  return (
    <div className="flex h-full md:min-h-[500px] bg-gray-900 text-gray-100 overflow-hidden">

    {/* Welcome window, shown once when the app opens */}
    <WelcomePopup />

    {/* Sidebar */}
    {sidebarVisible && !phoneClient && (
      <>
      {isPhone && <div className="fixed inset-0 z-30 bg-black/60" onClick={() => setSidebarVisible(false)} aria-hidden="true" />}
      <div className={`w-64 bg-gray-800 flex flex-col p-5 border-r border-gray-700 min-h-0 overflow-hidden ${isPhone ? 'fixed inset-y-0 left-0 z-40' : ''}`}>
      <div className="text-2xl font-bold mb-6 flex items-center gap-2 text-purple-400">
        <FaDice className="text-3xl" />
        <span>Dealer Portal</span>
      </div>

      {/* Scroll only the menu; keep sidebar height fixed and Logout pinned */}
      <nav className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 sidebar-scroll">
        <button
          onClick={() => openTab("Sell Department")}
          className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
            activeTab === "Sell Department" ? "bg-gray-700" : "hover:bg-gray-700"
          }`}
        >
          <FaBook className="text-purple-400" />
          Sell Department
        </button>

        {/* <button
          onClick={() => openTab("Purchase Department")}
          className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
            activeTab === "Purchase Department" ? "bg-gray-700" : "hover:bg-gray-700"
          }`}
        >
          <FaInbox className="text-green-400" />
          Purchase Department
        </button> */}

        <RoleBasedComponent requiredRoles={['distributor']}>
          <button
            onClick={() => openTab("draws")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "draws" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaCalendarAlt className="text-emerald-400" />
            Draws
          </button>
        </RoleBasedComponent>

        {/* Distributor-only features */}
        <RoleBasedComponent requiredRoles={['distributor', 'admin']}>
          <button
            onClick={() => openTab("hisab")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "hisab" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaCalculator className="text-blue-400" />
            Purchase Department
          </button>

          <button
            onClick={() => openTab("manage-users")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "manage-users" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaUsers className="text-blue-400" />
            Manage Users
          </button>

          <button
            onClick={() => openTab("manage-parties")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "manage-parties" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaUsers className="text-blue-400" />
            Party Accounts
          </button>

        </RoleBasedComponent>

        {/* Sale Vouchers and Total Sale Report available to normal users as well */}
        <RoleBasedComponent requiredRoles={['user','party','distributor','admin']}>
          <button
            onClick={() => openTab("reports")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "reports" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaFileAlt className="text-violet-400" />
            Sale Vouchers
          </button>
          <button
            onClick={() => openTab("total-sale-report")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "total-sale-report" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaFileAlt className="text-yellow-400" />
            Total Sale Report
          </button>

          <button
            onClick={() => openTab("search-bundle")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "search-bundle" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaSearch className="text-cyan-400" />
            Search Bundle
          </button>
        </RoleBasedComponent>

        {/* Emails only for distributors */}
        <RoleBasedComponent requiredRoles={['distributor']}>
          <button
            onClick={() => openTab("emails")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "emails" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaInbox className="text-yellow-400" />
            Emails
          </button>

          <button
            onClick={() => openTab("import-dbf")}
            className={`flex items-center px-3 py-2.5 rounded-md gap-2 transition-colors ${
              activeTab === "import-dbf" ? "bg-gray-700" : "hover:bg-gray-700"
            }`}
          >
            <FaFile className="text-yellow-300" />
            Import DBF
          </button>
        </RoleBasedComponent>
      </nav>

      <button
        className="mt-auto flex items-center px-3 py-2.5 rounded-md hover:bg-gray-700 gap-2 transition-colors"
        onClick={() => handleLogout(navigate)}
      >
        <FaSignOutAlt className="text-red-400" />
        Logout
      </button>
      </div>
      </>
    )}

    {/* Main Content Area */}
    <div className="flex-1 min-w-0 bg-gray-900 min-h-0 overflow-hidden flex flex-col">
      {operator && <OperatorBar />}
      {phoneClient ? (
        <MobileHeader
          draws={phoneDraws}
          draw={phoneDraw}
          onSelectDraw={setPhoneDrawId}
          drawSheetOpen={drawSheetOpen}
          setDrawSheetOpen={setDrawSheetOpen}
          user={user}
          onLogout={phoneLogout}
        />
      ) : (
        <CompactHeader onToggleSidebar={() => setSidebarVisible(v => !v)} />
      )}
      {user && !['distributor', 'admin'].includes(user.role) && <UnsavedBar />}

      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {/* Phones keep it mounted, so a half-typed entry survives a look at another tab. */}
        {(onSellTab || phoneClient) && (
          <div className={onSellTab ? "flex-1 min-h-0 flex flex-col" : "hidden"}>
            <Center onToggleSidebar={() => setSidebarVisible(v => !v)} sidebarVisible={sidebarVisible} phone={phone} />
          </div>
        )}
        {activeTab === "import-dbf" && (
          <Center
            onToggleSidebar={() => setSidebarVisible(v => !v)}
            sidebarVisible={sidebarVisible}
            initialImportOpen
          />
        )}

        {activeTab === "hisab" && <div className="h-full overflow-y-auto"><Hisab /></div>}
        {/* {activeTab === "Purchase Department" && <PurchaseDepartment />} */}
        {activeTab === "manage-users" && (
          <div className="h-full overflow-y-auto"><DistributerUsers /></div>
        )}
        {activeTab === "manage-parties" && <div className="h-full overflow-y-auto"><PartyManager /></div>}
        {activeTab === "reports" && <div className="h-full overflow-y-auto"><Reports phone={phone} /></div>}
        {activeTab === "total-sale-report" && <div className="h-full overflow-y-auto"><TotalSaleReport phone={phone} /></div>}
        {activeTab === "search-bundle" && <div className="h-full overflow-y-auto"><SearchBundle phone={phone} /></div>}
        <RoleBasedComponent requiredRoles={["distributor"]}>
          {activeTab === "draws" && <div className="h-full overflow-y-auto"><DistributorDraws /></div>}
          {activeTab === "emails" && <div className="h-full overflow-y-auto"><Emails /></div>}
        </RoleBasedComponent>
      </div>

      {phoneClient && user && <MobileTabs activeTab={activeTab} onChange={openTab} />}
    </div>
  </div>
  );
};

export default Layout;


