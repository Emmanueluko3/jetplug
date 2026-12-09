import React, { useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { Navigate, useLocation } from "react-router-dom";
import Sidebar, { AppFooter } from "../layouts/sidebar";
import { Outlet } from "react-router-dom";
import AppHeader from "../layouts/appheader";
import { AnimatePresence, motion } from "framer-motion";
import { hydrateSession } from "../store/features/auth/authSlice";

const AppTemplate: React.FC = () => {
  const dispatch = useAppDispatch();
  const user: any = useAppSelector((state) => state.auth.user);
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const sessionChecked = useAppSelector((state) => state.auth.sessionChecked);
  const location = useLocation();
  const divRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionChecked) {
      dispatch(hydrateSession());
    }
  }, [dispatch, sessionChecked]);

  useEffect(() => {
    if (divRef.current) {
      divRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  if (!sessionChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-600">
        Verifying session...
      </div>
    );
  }

  if (!user || !isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.5 }}
      >
        <div className="min-h-screen justify-center bg-[#F8FAFC] grid grid-flow-row grid-cols-12">
          <div className="col-span-3 bg-[#fff] hidden lg:block">
            <Sidebar />
          </div>
          <div className="col-span-12 lg:col-span-9 w-full overflow-hidden">
            <AppHeader />
            <AppFooter />
            <div className="overflow-y-auto no-scrollbar max-h-[75vh] lg:max-h-[88vh] p-4 lg:pr-16 lg:p-8 mb-32 lg:mb-auto ">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.7 }}
              >
                <Outlet />
              </motion.div>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default AppTemplate;
