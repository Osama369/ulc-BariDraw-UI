import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { FaUserShield, FaKey, FaEye, FaEyeSlash, FaDice } from "react-icons/fa";
import { useIsPhone } from "../hooks/useIsPhone";
import { useInstallApp } from "../hooks/useInstallApp";
import InstallSheet from "../components/mobile/InstallSheet";
import { forgetClient } from "../utils/operator";

const Login = () => {
  const [dealerId, setDealerId] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const isPhone = useIsPhone();
  const { isInstalled } = useInstallApp();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!dealerId || !password) {
      setMessage("Both fields are required!");
      return;
    }
    // Kept on this page: the app-wide spinner unmounts the form, which lost the error message.
    setSubmitting(true);

    const loginData = { dealerId, password };

    try {
      const response = await axios.post("/api/v1/auth/user-login", loginData);
      localStorage.setItem("token", response.data.token);
      forgetClient(); // an operator chooses its client after each login
      navigate("/");
    } catch (error) {
      setMessage(error.response ? error.response.data?.error || "Invalid credentials" : "No connection to the server. Check your internet and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (isPhone) {
    const box = "h-[52px] w-full rounded-lg border border-gray-600 bg-gray-800 px-3.5 text-[17px] text-white";
    return (
      <div className="flex h-full flex-col overflow-y-auto bg-gray-900 px-6 pb-6 pt-12 text-gray-100">
        <FaDice aria-hidden="true" className="self-center text-6xl text-purple-400" />
        <h1 className="mt-3 text-center text-[26px] font-bold text-purple-300">PBTS Software</h1>
        <p className="mb-6 text-center text-gray-400">Dealer Portal</p>

        <form onSubmit={handleSubmit} className="mb-6">
          <label htmlFor="dealer-id" className="mb-1.5 block text-sm text-gray-300">Dealer ID</label>
          <input id="dealer-id" type="text" autoComplete="username" autoCapitalize="none" value={dealerId} onChange={(e) => setDealerId(e.target.value)} required className={box} />

          <label htmlFor="password" className="mb-1.5 mt-4 block text-sm text-gray-300">Password</label>
          <div className="relative">
            <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required className={`${box} pr-12`} />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-gray-400">
              {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
            </button>
          </div>

          {message && <p role="alert" className="mt-4 rounded-lg bg-red-950 p-3 text-[15px] text-red-200">{message}</p>}
          <button type="submit" disabled={submitting} className="mt-5 min-h-[54px] w-full rounded-lg bg-purple-700 text-[17px] font-bold text-white disabled:opacity-60">
            {submitting ? "Logging in..." : "Log in"}
          </button>
        </form>

        {!isInstalled && (
          <section className="mt-auto rounded-xl bg-gray-800 p-4">
            <h2 className="font-semibold">Put this app on your phone</h2>
            <p className="mb-3 mt-1 text-sm text-gray-300">Opens from your home screen, full screen, without the browser bar.</p>
            <button type="button" onClick={() => setInstallOpen(true)} className="min-h-12 w-full rounded-lg bg-green-700 font-bold text-white">Install app</button>
          </section>
        )}
        {installOpen && <InstallSheet onClose={() => setInstallOpen(false)} />}
      </div>
    );
  }

  return (
    <div className="flex justify-center items-center h-screen bg-gray-900 text-gray-100">
      <div className="bg-gray-800 p-6 rounded-lg shadow-lg w-96 border border-gray-700">
        <h2 className="text-2xl font-semibold mb-4 text-center">User Login</h2>

        {message && <p className="text-center text-red-500">{message}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <label className="block font-medium flex items-center gap-2">
              <FaUserShield className="text-blue-400" /> Dealer ID:
            </label>
            <input
              type="text"
              value={dealerId}
              onChange={(e) => setDealerId(e.target.value)}
              required
              className="w-full p-2 border rounded bg-gray-700 text-white"
              placeholder="Enter your Dealer ID"
            />
          </div>

          <div className="relative">
            <label className="block font-medium flex items-center gap-2">
              <FaKey className="text-green-400" /> Password:
            </label>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full p-2 border rounded bg-gray-700 text-white pr-10"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-2 flex items-center"
            >
              {showPassword ? <FaEyeSlash className="text-gray-400" /> : <FaEye className="text-gray-400" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-500 transition-all disabled:opacity-60"
          >
            {submitting ? "Logging in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;