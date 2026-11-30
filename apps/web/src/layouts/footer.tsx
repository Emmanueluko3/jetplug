import { faFacebookF } from "@fortawesome/free-brands-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";
import { Link } from "react-router-dom";
import LogoFooter from "../assets/images/logo-footer.png";
import JetPlugLogo from "../components/common/logo";
import { useTranslation } from "react-i18next";

const Footer: React.FC = () => {
  const { t } = useTranslation();
  const navlinks = [
    { label: t("Home"), href: "/" },
    { label: t("About Us"), href: "/about" },
    { label: t("Services"), href: "/services" },
    { label: t("Pricing"), href: "/services#pricing" },
    { label: t("Booking"), href: "/booking" },
    { label: t("Contact Us"), href: "/contact-us" },
  ];
  return (
    <div className="flex flex-col bg-[#0F172A] text-slate-400 py-16 lg:py-24 border-t border-slate-800">
      <div className="grid grid-flow-row grid-cols-1 lg:grid-cols-2 gap-10 px-4 lg:px-24 lg:mb-24 mb-10">
        <div className="">
          <Link to="/" className="mb-6 flex items-center">
            <JetPlugLogo variant="dark" className="h-10 lg:h-14 w-auto" />
          </Link>
          <p className="text-slate-400 text-sm lg:text-base font-medium leading-relaxed">
            {t(
              "JetPlug represents the future of electric mobility, a future without constraints, without compromise. Join us in embracing the freedom of charging at home or at work. Redefine your electric driving experience with JetPlug today!"
            )}
          </p>
        </div>
        <div className="">
          <h2 className="font-bold text-3xl lg:text-5xl mb-5 lg:mb-8 text-white tracking-tight">MENU</h2>
          <div className="flex flex-col border border-slate-800 rounded-xl overflow-hidden">
            {navlinks.map((item, index) => (
              <Link
                to={item.href}
                key={index}
                className="border-b border-slate-800 p-4 transition-all lg:hover:text-primary-500 font-bold hover:bg-slate-800/50"
              >
                {item.label.toLocaleUpperCase()}
              </Link>
            ))}
          </div>
        </div>
      </div>
      <hr className="border-slate-800 my-8"></hr>
      <div className="flex justify-between items-center flex-col lg:flex-row w-full px-4 lg:px-24">
        <p className="text-gray-400 text-center lg:text-start lg:w-1/3 order-last lg:order-first font-medium">
          {t("© 2024 JetPlug. I Design 6 Sens Communications.")}
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-3 grid-flow-row lg:grid-flow-col gap-1 items-center mb-4 lg:mb-0">
          <Link
            to="/privacy-policies"
            className="lg:hover:text-primary-500 transition-all text-sm lg:text-base text-center text-nowrap font-medium"
          >
            {t("Privacy Policies")}
          </Link>
          <Link
            to="/service-agreement"
            className="lg:hover:text-primary-500 transition-all text-sm lg:text-base text-center text-nowrap font-medium"
          >
            {t("Service Agreement")}
          </Link>
          <Link
            to="/terms&conditions"
            className="lg:hover:text-primary-500 transition-all text-sm lg:text-base text-center text-nowrap font-medium"
          >
            {t("Terms and Conditions")}
          </Link>
        </div>
        <Link
          to="/"
          className="text-primary-500 lg:hover:text-primary-700 transition-all mb-4 lg:mb-0 lg:mr-4 order-first lg:order-last"
        >
          <FontAwesomeIcon icon={faFacebookF} className="h-5" />
        </Link>
      </div>
    </div>
  );
};

export default Footer;
