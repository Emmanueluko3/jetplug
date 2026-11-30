import React, { useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import MobileChargeBus from "../../../assets/images/MobileChargebus.png";
import Logo from "../../../assets/images/logo.png";
import JetPlugLogo from "../../../components/common/logo";
import { Button } from "../../../components/common/button";
import { InputIcon } from "../../../components/common/input";
import { useTranslation } from "react-i18next";
import { useMutation } from "@apollo/client/react";
import { REGISTER_MUTATION } from "../../../api/queries";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import { loginSuccess } from "../../../store/features/auth/authSlice";
import toast from "react-hot-toast";
import { fileToBase64 } from "../../../utils/base64";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faImage } from "@fortawesome/free-solid-svg-icons";

const Signup: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [signupData, setSignupData] = useState<any>({
    profile_image: null,
    first_name: "",
    last_name: "",
    phone: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [signupError, setSignupError] = useState<any>({
    profile_image: null,
    first_name: "",
    last_name: "",
    phone: "",
    email: "",
    password: "",
    confirm_password: "",
  });

  const [registerMutation, { loading: isLoading }] = useMutation<any>(REGISTER_MUTATION);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, files } = e.target;
    const sanitizedPhone = value.replace(/\D/g, "");

    switch (name) {
      case "profile_image":
        if (files) {
          setSignupData({
            ...signupData,
            profile_image: files[0],
          });
        }
        break;
      case "phone":
        setSignupData({
          ...signupData,
          phone: sanitizedPhone,
        });

        break;
      default:
        setSignupData({
          ...signupData,
          [name]: value,
        });
        break;
    }
  };

  const validateField = (name: string, value: any) => {
    switch (name) {
      case "first_name":
      case "last_name":
        return value.trim() ? "" : "This field is required";
      case "phone":
        return /^\d{8,12}$/.test(value.trim())
          ? ""
          : "Phone number must be between 8 and 12 digits";
      case "email":
        return /^[\w-]+@([\w-]+\.)+[\w-]{2,4}$/.test(value)
          ? ""
          : "Invalid email";
      case "password":
        return value.length >= 6
          ? ""
          : "Password must be at least 6 characters";
      case "confirm_password":
        return value === signupData.password ? "" : "Passwords do not match";
      default:
        return "";
    }
  };

  const validateForm = () => {
    const errors = Object.entries(signupData).reduce((acc, [name, value]) => {
      const error = validateField(name, value);
      if (error) acc[name] = error;
      return acc;
    }, {} as any);

    setSignupError(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      try {
        const {
          profile_image,
          first_name,
          last_name,
          phone,
          email,
          password,
        } = signupData;
        let profileImageBase64 = null;
        if (profile_image) {
          profileImageBase64 = await fileToBase64(profile_image);
        }

        const payload = {
          firstName: first_name,
          lastName: last_name,
          phoneNumber: phone,
          email,
          password,
          profileImageBase64,
        };

        const { data } = await registerMutation({
          variables: { input: payload }
        });

        dispatch(loginSuccess(data.register));
        toast.success("Account created successfully");
      } catch (error: any) {
        if (error.graphQLErrors?.length > 0) {
          return toast.error(error.graphQLErrors[0].message);
        }
        toast.error("Unknown error occurred");
        console.log("error message", error);
      }
    }
  };

  const user: any = useAppSelector((state) => state.auth.user);
  const isAuthenticated: any = localStorage.getItem("accessToken");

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
        backgroundAttachment: "fixed",
        backgroundSize: "cover",
      }}
      className="w-full flex items-center justify-center min-h-screen py-12 px-4"
    >
      <div className="p-8 lg:p-10 w-full max-w-lg flex flex-col justify-center items-center bg-white rounded-2xl shadow-2xl border border-slate-100 text-center my-6">
        <Link to="/" className="mb-6 lg:mb-8 flex items-center justify-center">
          <JetPlugLogo className="h-11 lg:h-14 w-auto" />
        </Link>

        <h2 className="font-semibold text-3xl mb-3 text-center">
          {t("Create an account")}
        </h2>

        <p className="text-grey-700 font-medium text-sm text-center">
          {t("Already have an account")}?{" "}
          <Link to="/login" className="text-primary-500 font-semibold">
            {t("Log in")}
          </Link>
        </p>

        <form
          onSubmit={handleSignup}
          className="w-full flex flex-col items-center justify-center"
        >
          {/* Profile Image */}
          <div className="w-fit my-3 flex flex-col items-center justify-center">
            <div
              onClick={() => imageInputRef?.current?.click()}
              className="w-14 h-14 lg:h-20 lg:w-20 border-2 border-dashed lg:hover:border-solid transition-all border-primary-500 rounded-full cursor-pointer mb-2 flex justify-center items-center"
            >
              {signupData.profile_image ? (
                <img
                  src={URL.createObjectURL(signupData.profile_image)}
                  className="h-full w-full rounded-full object-cover"
                  alt=""
                />
              ) : (
                <FontAwesomeIcon
                  className="text-primary-400 text-xl"
                  icon={faImage}
                />
              )}
            </div>
            <p className="text-primary-500 text-xs">
              {t("Upload profile picture")} <br />*
              {t("drag or browse from device")}
            </p>
            <input
              type="file"
              className="hidden"
              name="profile_image"
              accept="image/*"
              ref={imageInputRef}
              onChange={handleChange}
            />
          </div>
          {/* First Name */}
          <div className="w-full mb-5 text-start">
            <InputIcon
              name="first_name"
              type="text"
              value={signupData.first_name}
              onChange={handleChange}
              placeholder={t("First name")}
              maxLength={40}
              autoComplete="off"
            />
            {signupError.first_name && (
              <p className="text-red-500 text-sm">{signupError.first_name}</p>
            )}
          </div>
          <div className="w-full mb-5 text-start">
            <InputIcon
              name="last_name"
              type="text"
              value={signupData.last_name}
              onChange={handleChange}
              placeholder={t("Last name")}
              maxLength={40}
              autoComplete="off"
            />
            {signupError.last_name && (
              <p className="text-red-500 text-sm">{signupError.last_name}</p>
            )}
          </div>
          <div className="w-full mb-5 text-start">
            <InputIcon
              name="phone"
              type="tel"
              pattern="\d*"
              value={signupData.phone}
              onChange={handleChange}
              placeholder={t("Phone number")}
              maxLength={16}
              autoComplete="off"
            />
            {signupError.phone && (
              <p className="text-red-500 text-sm">{signupError.phone}</p>
            )}
          </div>
          {/* Email */}
          <div className="w-full mb-5 text-start">
            <InputIcon
              name="email"
              type="email"
              value={signupData.email}
              onChange={handleChange}
              placeholder={t("Email")}
              maxLength={40}
              autoComplete="off"
            />
            {signupError.email && (
              <p className="text-red-500 text-sm">{signupError.email}</p>
            )}
          </div>
          {/* Passwords */}
          <div className="w-full mb-5 text-start">
            <InputIcon
              name="password"
              type="password"
              value={signupData.password}
              onChange={handleChange}
              placeholder={t("Password")}
              maxLength={40}
              autoComplete="off"
              onPaste={(e) => e.preventDefault()}
            />
            {signupError.password && (
              <p className="text-red-500 text-sm">{signupError.password}</p>
            )}
          </div>
          <div className="w-full mb-5 text-start">
            <InputIcon
              name="confirm_password"
              type="password"
              value={signupData.confirm_password}
              onChange={handleChange}
              placeholder={t("Confirm password")}
              maxLength={40}
              autoComplete="off"
              onPaste={(e) => e.preventDefault()}
            />
            {signupError.confirm_password && (
              <p className="text-red-500 text-sm">
                {signupError.confirm_password}
              </p>
            )}
          </div>

          {/* terms and condition */}
          <div className="flex items-center mb-8 w-full">
            <input type="checkbox" className="h-4 w-4 border-0 mr-3" />
            <span className="text-sm font-medium">
              {t("I accept all")}{" "}
              <Link
                to="/terms&conditions"
                className="text-sm font-medium text-blue-500  lg:hover:text-blue-700"
              >
                {t("terms")}
              </Link>{" "}
              &{" "}
              <Link
                to="/terms&conditions"
                className="text-sm font-medium text-blue-500 lg:hover:text-blue-700"
              >
                {t("conditions")}
              </Link>
              {/* {t("I accept all terms & conditions")} */}
            </span>
          </div>

          <Button
            isLoading={isLoading}
            disabled={isLoading}
            type="submit"
            className="w-full"
          >
            {t("Create Account")}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default Signup;
