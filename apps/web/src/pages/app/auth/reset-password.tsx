import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import MobileChargeBus from "../../../assets/images/MobileChargebus.png";
import Logo from "../../../assets/images/logo.png";
import JetPlugLogo from "../../../components/common/logo";
import { Button } from "../../../components/common/button";
import { InputIcon } from "../../../components/common/input";
import { useTranslation } from "react-i18next";
import { useMutation } from "@apollo/client/react";
import { RESET_PASSWORD_MUTATION } from "../../../api/queries";
import { useAppSelector } from "../../../store/hooks";
import toast from "react-hot-toast";
import Swal from "sweetalert2";

const ResetPassword: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { resetData } = location.state || {};
  const [resetPasswordData, setResetPasswordData] = useState({
    password: "",
    confirm_password: "",
  });
  const [resetPasswordError, setResetPasswordError] = useState({
    password: "",
    confirm_password: "",
  });
  const [resetMutation, { loading: isLoading }] = useMutation<any>(RESET_PASSWORD_MUTATION);
  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setResetPasswordData({
      ...resetPasswordData,
      [name]: value,
    });
  };

  const user: any = useAppSelector((state) => state.auth.user);
  const isAuthenticated = localStorage.getItem("accessToken");

  useEffect(() => {
    setResetPasswordData({
      password: "",
      confirm_password: "",
    });
    setResetPasswordError({
      password: "",
      confirm_password: "",
    });
  }, [location, user]);

  const validateField = (name: string, value: any) => {
    switch (name) {
      case "password":
        return value.length >= 6
          ? ""
          : "Password must be at least 6 characters";
      case "confirm_password":
        return value === resetPasswordData.password
          ? ""
          : "Passwords do not match";
      default:
        return "";
    }
  };

  const validateForm = () => {
    const errors = Object.entries(resetPasswordData).reduce(
      (acc, [name, value]) => {
        const error = validateField(name, value);
        if (error) acc[name] = error;
        return acc;
      },
      {} as any
    );

    setResetPasswordError(errors);
    return Object.keys(errors).length === 0;
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      try {
        const { data } = await resetMutation({
          variables: { input: { ...resetData, ...resetPasswordData } }
        });
        if (data.resetPassword) {
          Swal.fire({
            title: "Success!",
            text: data.resetPassword,
            icon: "success",
          });

          navigate(`/login`, {
            replace: true,
          });
        }
      } catch (error: any) {
        if (error.graphQLErrors?.length > 0) {
          return toast.error(error.graphQLErrors[0].message);
        }
        toast.error("Unknown error occurred");
        console.log("error message", error);
      }
    }
  };
  if (user && isAuthenticated && isAuthenticated.trim() !== "undefined") {
    return user?.is_superuser ? (
      <Navigate to="/admin" replace />
    ) : (
      <Navigate to="/dashboard" replace />
    );
  }

  return (
    <div
      style={{
        backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.75), rgba(15, 23, 42, 0.75)), url('${MobileChargeBus}')`,
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
        backgroundSize: "cover",
      }}
      className="w-full flex items-center justify-center min-h-screen py-10 px-4"
    >
      <div className="p-8 lg:p-10 w-full max-w-md flex flex-col justify-center items-center bg-white rounded-2xl shadow-2xl border border-slate-100 text-center">
        <Link to="/" className="mb-6 lg:mb-8 flex items-center justify-center">
          <JetPlugLogo className="h-11 lg:h-14 w-auto" />
        </Link>

        <h2 className="font-semibold text-3xl mb-3 text-center">
          {t("Reset password")}
        </h2>

        <form onSubmit={handleResetPassword} className="my-5 w-full">
          <div className="w-full mb-4 text-start">
            <InputIcon
              name="password"
              type="password"
              value={resetPasswordData.password}
              onChange={handleChange}
              placeholder={t("New Password")}
              maxLength={40}
              autoComplete="off"
            />
            {resetPasswordError.password && (
              <p className="text-red-500 text-sm">
                {resetPasswordError.password}
              </p>
            )}
          </div>
          <div className="w-full mb-6 text-start">
            <InputIcon
              name="confirm_password"
              type="password"
              value={resetPasswordData.confirm_password}
              onChange={handleChange}
              placeholder={t("Confirm New Password")}
              maxLength={40}
              autoComplete="off"
            />
            {resetPasswordError.confirm_password && (
              <p className="text-red-500 text-sm">
                {resetPasswordError.confirm_password}
              </p>
            )}
          </div>

          <Button
            type="submit"
            isLoading={isLoading}
            disabled={isLoading}
            className="w-full"
          >
            {t("Set New Password")}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
